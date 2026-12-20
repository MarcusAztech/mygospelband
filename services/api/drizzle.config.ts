import { defineConfig } from 'drizzle-kit';

// As migrações ficam em db/migrations, na raiz do monorepo.
// As de RLS e funções são escritas à mão (drizzle-kit generate --custom).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/esquema/index.ts',
  out: '../../db/migrations',
  dbCredentials: { url: process.env.DATABASE_URL ?? 'postgres://localhost/mygospelband' },
  casing: 'snake_case',
});
