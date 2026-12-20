import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/** Aplica as migrações de db/migrations com o usuário dono das tabelas (DATABASE_URL). */
export async function migrar(url: string): Promise<void> {
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    const pasta = process.env.PASTA_MIGRACOES ?? fileURLToPath(new URL('../../../../db/migrations', import.meta.url));
    await migrate(drizzle(pool), { migrationsFolder: pasta });
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('Defina DATABASE_URL (veja .env.example).');
    process.exit(1);
  }
  await migrar(url);
  console.log('Migrações aplicadas.');
}
