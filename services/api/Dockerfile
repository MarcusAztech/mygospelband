# syntax=docker/dockerfile:1.7
# Imagem de produção da API. Construir a partir da raiz do monorepo:
#   docker build -f services/api/Dockerfile -t mygospelband-api .
FROM node:22-bookworm-slim AS construcao
WORKDIR /repo
RUN corepack enable
COPY . .
# O deploy com --legacy ignora o pnpm-lock.yaml e baixa a versão mais nova de tudo; assim ele segue o lockfile.
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @mgb/contratos --filter @mgb/protocolo --filter @mgb/escuta build \
 && pnpm --filter @mgb/api build \
 && pnpm --filter @mgb/web build \
 && pnpm --config.inject-workspace-packages=true --filter @mgb/api deploy --prod /saida
# App web na mesma origem da API (EXPO_PUBLIC_API_URL vazio = chama /v1 do próprio endereço).
RUN node packages/escuta/para-o-app.mjs \
 && cd apps/mobile && EXPO_PUBLIC_API_URL= EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 npx expo export -p web --output-dir /web

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PASTA_MIGRACOES=/app/migracoes \
    PASTA_WEB=/app/web \
    PORTA=3000
WORKDIR /app
COPY --from=construcao /saida /app
COPY db/migrations /app/migracoes
COPY --from=construcao /web /app/web
# O modelo que separa os instrumentos (SCNet, 13 MB). Fica no nosso servidor: o app não chama outros sites.
# O endereço aponta para uma revisão fixa e o arquivo só entra se for exatamente este. Ver packages/escuta/LICENCAS.md.
ADD --chmod=644 --checksum=sha256:98228931494151762a1c4ab1ec7899a894b1f81fd4a509921a9d2f9bacc50845 \
  https://huggingface.co/audiojs/scnet/resolve/e71bcdb42bce1d62b7fae25ba90fcbcf90f73f46/scnet.int8.onnx \
  /app/web/escuta/scnet/scnet.int8.onnx
# Site de apresentação, em /site.
COPY --from=construcao /repo/apps/web/dist /app/web/site
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/saude').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Aplica as migrações com o usuário dono (DATABASE_URL) e sobe a API com o usuário mgb_app (DATABASE_URL_APP).
# A senha do dono só serve para migrar: a API sobe sem ela, porque o dono não passa pelo isolamento entre igrejas.
CMD ["sh", "-c", "node dist/db/migrar.js && exec env -u DATABASE_URL node dist/index.js"]
