# Imagem de produção da API. Construir a partir da raiz do monorepo:
#   docker build -f services/api/Dockerfile -t mygospelband-api .
FROM node:22-bookworm-slim AS construcao
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @mgb/contratos build \
 && pnpm --filter @mgb/api build \
 && pnpm --filter @mgb/api deploy --prod --legacy /saida

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PASTA_MIGRACOES=/app/migracoes \
    PORTA=3000
WORKDIR /app
COPY --from=construcao /saida /app
COPY db/migrations /app/migracoes
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/saude').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Aplica as migrações com o usuário dono (DATABASE_URL) e sobe a API com o usuário mgb_app (DATABASE_URL_APP).
CMD ["sh", "-c", "node dist/db/migrar.js && exec node dist/index.js"]
