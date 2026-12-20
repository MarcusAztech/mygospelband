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

## Login

E-mail com código de 6 números (`POST /v1/auth/codigo` e `POST /v1/auth/entrar`), sessão por token
(`Authorization: Bearer`). O código vale 10 minutos, morre após 5 tentativas erradas e cada e-mail
pode pedir 5 por hora; cada IP faz até 10 pedidos de login por minuto. O banco guarda só hashes.
As tabelas `codigos_login` e `sessoes` ficam fechadas ao usuário da API: ele só usa as funções
`mgb_login_*` e `mgb_sessao_*` (migração 0004). Em desenvolvimento o código aparece no log da API.

## MCP

`POST /mcp` (Streamable HTTP, sem estado), com o mesmo token do login em `Authorization: Bearer`.
Na F1 só há ferramentas de leitura (ADR 0001 da revisão crítica): `eu` e `musicas_listar`.
Cada ferramenta chama a mesma consulta da rota REST (`src/servicos/consultas.ts`), e o texto escrito
por usuários vai com um aviso para o assistente tratar como dado, não como instrução.
