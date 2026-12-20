# db/migrations

Migrações do PostgreSQL, aplicadas em ordem com `pnpm db:migrar`.

- `0000_funcoes-base.sql`: UUID v7, gatilho de `alterado_em` e funções de contexto (escrita à mão).
- `0001_esquema-inicial.sql`: tabelas da F1, gerada pelo Drizzle a partir de `services/api/src/db/esquema`.
- `0002_rls.sql`: isolamento entre igrejas e permissões do usuário da API (escrita à mão).

Migrações que mudam dados seguem três etapas: adiciona, migra, remove.
