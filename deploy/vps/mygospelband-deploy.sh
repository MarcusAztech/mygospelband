#!/usr/bin/env bash
# Deploy automático da API do MyGospelBand na VPS.
#
# Roda pelo timer systemd (mygospelband-deploy.timer). A cada execução:
#   1. baixa ghcr.io/marcusaztech/mygospelband-api:producao (tag que o GitHub só
#      põe quando o CI e a imagem do último commit do main passaram);
#   2. se o digest for o mesmo que já está no .env, não faz nada;
#   3. faz o pg_dump do banco em /var/backups/aztech/ (sem backup, não sobe);
#   4. troca IMAGEM_API no .env pelo digest novo e sobe só a API;
#   5. confere a rede mgb_tunel e o /saude por dentro do contêiner;
#   6. se falhar, volta o .env e a imagem anterior e anota o digest como falho
#      (não tenta o mesmo digest de novo; um commit novo gera outro digest).
#
# A migração do banco roda quando o contêiner sobe e não é desfeita na volta:
# se precisar desfazer o banco, use o dump desta execução (pg_restore).
#
# Configuração opcional em /etc/default/mygospelband-deploy (mesmas variáveis abaixo).
set -Eeuo pipefail

PASTA="${PASTA:-/docker/mygospelband}"
ARQ_ENV="${ARQ_ENV:-$PASTA/.env}"
ARQ_COMPOSE="${ARQ_COMPOSE:-$PASTA/docker-compose.yml}"
PROJETO="${PROJETO:-mygospelband}"
REPO_IMAGEM="${REPO_IMAGEM:-ghcr.io/marcusaztech/mygospelband-api}"
TAG="${TAG:-producao}"
CONTEINER_API="${CONTEINER_API:-mygospelband-api}"
CONTEINER_BANCO="${CONTEINER_BANCO:-mygospelband-banco}"
REDE_TUNEL="${REDE_TUNEL:-mgb_tunel}"
PASTA_BACKUP="${PASTA_BACKUP:-/var/backups/aztech}"
MANTER_BACKUPS="${MANTER_BACKUPS:-10}"
PASTA_ESTADO="${PASTA_ESTADO:-/var/lib/mygospelband-deploy}"
ESPERA_SAUDE="${ESPERA_SAUDE:-120}"   # segundos

log() { echo "[$(date -u +%FT%TZ)] $*"; }

exec 9>/run/mygospelband-deploy.lock
flock -n 9 || { log "outra execução em andamento; saindo"; exit 0; }

mkdir -p "$PASTA_ESTADO" "$PASTA_BACKUP"
ARQ_FALHAS="$PASTA_ESTADO/digests-falhos"
touch "$ARQ_FALHAS"

compose() {
  docker compose -p "$PROJETO" --project-directory "$PASTA" -f "$ARQ_COMPOSE" --env-file "$ARQ_ENV" "$@"
}

garantir_rede() {
  if ! docker inspect -f '{{json .NetworkSettings.Networks}}' "$CONTEINER_API" | grep -q "\"$REDE_TUNEL\""; then
    log "ligando $CONTEINER_API à rede $REDE_TUNEL"
    docker network connect "$REDE_TUNEL" "$CONTEINER_API"
  fi
}

saude_ok() {
  local fim=$(( $(date +%s) + ESPERA_SAUDE ))
  while [ "$(date +%s)" -lt "$fim" ]; do
    if docker exec "$CONTEINER_API" node -e \
      "fetch('http://127.0.0.1:3000/saude').then(r=>r.json()).then(j=>process.exit(j.situacao==='ok'?0:1)).catch(()=>process.exit(1))" \
      >/dev/null 2>&1; then
      return 0
    fi
    sleep 3
  done
  return 1
}

subir() {
  compose up -d --no-deps api
  garantir_rede
}

# 1. Imagem marcada para produção
docker pull -q "$REPO_IMAGEM:$TAG" >/dev/null
NOVA=$(docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' "$REPO_IMAGEM:$TAG" \
  | grep "^$REPO_IMAGEM@sha256:" | head -n1 || true)
[ -n "$NOVA" ] || { log "não achei o digest de $REPO_IMAGEM:$TAG"; exit 1; }

ATUAL=$(grep -E '^IMAGEM_API=' "$ARQ_ENV" | tail -n1 | cut -d= -f2- || true)

# 2. Nada a fazer?
if [ "$ATUAL" = "$NOVA" ]; then exit 0; fi
if grep -qxF "$NOVA" "$ARQ_FALHAS"; then exit 0; fi

REVISAO=$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$NOVA" 2>/dev/null || true)
CURTO="${REVISAO:0:8}"; [ -n "$CURTO" ] || CURTO="${NOVA##*sha256:}"; CURTO="${CURTO:0:8}"
CARIMBO=$(date -u +%Y%m%d-%H%M%S)
log "nova imagem: $NOVA (commit ${REVISAO:-?}); atual: ${ATUAL:-nenhuma}"

# 3. Backup antes de tudo
DUMP="$PASTA_BACKUP/mygospelband-auto-pre-$CURTO-$CARIMBO.dump"
if ! docker exec "$CONTEINER_BANCO" pg_dump -U mgb_dono -d mygospelband -Fc > "$DUMP.parcial"; then
  rm -f "$DUMP.parcial"
  log "pg_dump falhou; deploy cancelado"
  exit 1
fi
mv "$DUMP.parcial" "$DUMP"
chmod 600 "$DUMP"
log "backup: $DUMP ($(du -h "$DUMP" | cut -f1))"

# 4. Troca a imagem e sobe
ENV_BAK="$ARQ_ENV.bak-auto-$CARIMBO"
cp -p "$ARQ_ENV" "$ENV_BAK"
if grep -qE '^IMAGEM_API=' "$ARQ_ENV"; then
  sed -i "s#^IMAGEM_API=.*#IMAGEM_API=$NOVA#" "$ARQ_ENV"
else
  printf '\nIMAGEM_API=%s\n' "$NOVA" >> "$ARQ_ENV"
fi

# 5. Confere
if subir && saude_ok; then
  log "OK: API no ar com $NOVA (commit ${REVISAO:-?})"
  echo "$CARIMBO $NOVA ${REVISAO:-?} ok" >> "$PASTA_ESTADO/historico"
else
  # 6. Volta
  log "FALHOU: /saude não respondeu ok em ${ESPERA_SAUDE}s; voltando para ${ATUAL:-a configuração anterior}"
  docker logs --tail 40 "$CONTEINER_API" 2>&1 | sed 's/^/  api> /' || true
  echo "$NOVA" >> "$ARQ_FALHAS"
  cp -p "$ENV_BAK" "$ARQ_ENV"
  echo "$CARIMBO $NOVA ${REVISAO:-?} falhou" >> "$PASTA_ESTADO/historico"
  if subir && saude_ok; then
    log "voltou: API no ar com a imagem anterior. Banco: se a migração nova atrapalhar, restaurar $DUMP"
  else
    log "ATENÇÃO: a volta também não respondeu ok. Ver docker logs $CONTEINER_API e o backup $DUMP"
  fi
  exit 1
fi

# Limpeza: mantém os últimos backups automáticos, .env.bak automáticos e imagens soltas
ls -1t "$PASTA_BACKUP"/mygospelband-auto-pre-*.dump 2>/dev/null | tail -n +$((MANTER_BACKUPS + 1)) | xargs -r rm -f
ls -1t "$ARQ_ENV".bak-auto-* 2>/dev/null | tail -n +$((MANTER_BACKUPS + 1)) | xargs -r rm -f
docker image prune -f >/dev/null 2>&1 || true
