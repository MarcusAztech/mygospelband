# services/api

API em TypeScript: Fastify, Zod e Drizzle. O OpenAPI sai do próprio código em `GET /v1/openapi.json`.

## Rodar

```bash
cp ../../.env.example ../../.env   # na raiz
docker compose up -d banco         # na raiz
pnpm db:migrar                     # aplica db/migrations
pnpm dev                           # http://localhost:3000/saude
pnpm test                          # inclui o teste de vazamento entre igrejas
```

## Banco

- Esquema em `src/db/esquema/`, um arquivo por domínio (quadro p11).
- `pnpm db:gerar` cria a migração a partir do esquema. Funções e RLS são escritas à mão
  (`drizzle-kit generate --custom`).
- A API conecta com `DATABASE_URL_APP` (usuário `mgb_app`), que não é dono das tabelas e não fura o RLS.
  As migrações usam `DATABASE_URL` (dono).
- Toda consulta de dados da igreja passa por `comContexto(banco, { igrejaId, usuarioId }, fn)`,
  que define a igreja só dentro da transação.
- Toda tabela nova precisa de RLS. O teste `test/isolamento.test.ts` falha se faltar.
