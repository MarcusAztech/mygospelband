# Deploy automático da API na VPS

O GitHub marca a imagem `ghcr.io/marcusaztech/mygospelband-api:producao` quando o
**CI** e a **Imagem da API** do último commit do `main` terminam verdes
(workflow `promover-producao.yml`). Na VPS, um timer systemd roda a cada 5 minutos o
`mygospelband-deploy.sh`, que:

1. baixa `:producao` e compara o digest com o `IMAGEM_API` do `.env`; se for igual, sai;
2. faz `pg_dump` do banco em `/var/backups/aztech/mygospelband-auto-pre-<commit>-<data>.dump`
   (se o backup falhar, não sobe nada);
3. grava `IMAGEM_API=<repo>@sha256:<digest>` no `.env` (cópia em `.env.bak-auto-<data>`)
   e sobe só a API (`docker compose ... up -d --no-deps api`);
4. garante a rede `mgb_tunel` e confere o `/saude` por dentro do contêiner (até 120 s);
5. se falhar, volta o `.env` e a imagem anterior e anota o digest em
   `/var/lib/mygospelband-deploy/digests-falhos` para não tentar de novo.

A migração do banco roda quando o contêiner sobe e **não** é desfeita na volta. Se for
preciso desfazer o banco, restaure o dump daquela execução.

## Instalar (como root na VPS)

```sh
BASE=https://raw.githubusercontent.com/MarcusAztech/mygospelband/main/deploy/vps
curl -fsSL $BASE/mygospelband-deploy.sh      -o /usr/local/sbin/mygospelband-deploy
curl -fsSL $BASE/mygospelband-deploy.service -o /etc/systemd/system/mygospelband-deploy.service
curl -fsSL $BASE/mygospelband-deploy.timer   -o /etc/systemd/system/mygospelband-deploy.timer
chmod 755 /usr/local/sbin/mygospelband-deploy
systemctl daemon-reload
systemctl start mygospelband-deploy.service   # primeira rodada, na hora
journalctl -u mygospelband-deploy -n 50 --no-pager
systemctl enable --now mygospelband-deploy.timer
```

Antes, confira que `/docker/mygospelband/docker-compose.yml` usa `image: ${IMAGEM_API...}`
no serviço `api`. Se a pasta, o arquivo ou os nomes forem outros, ajuste em
`/etc/default/mygospelband-deploy` (variáveis no topo do script: `PASTA`, `ARQ_ENV`,
`ARQ_COMPOSE`, `PROJETO`, `CONTEINER_API`, `CONTEINER_BANCO`, `REDE_TUNEL`...).

## Acompanhar e controlar

- Últimas rodadas: `journalctl -u mygospelband-deploy -n 100 --no-pager`
- Histórico: `cat /var/lib/mygospelband-deploy/historico`
- Pausar: `systemctl disable --now mygospelband-deploy.timer`
- Tentar de novo um digest que falhou: apague a linha dele em `digests-falhos`.
- Voltar à mão: troque `IMAGEM_API` no `.env` (ou use um `.env.bak-auto-*`) e suba a API;
  com o timer ligado, ele só troca de novo quando sair um `:producao` diferente.
