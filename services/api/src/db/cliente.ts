import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as esquema from './esquema/index.js';

export type Banco = NodePgDatabase<typeof esquema>;
export type Transacao = Parameters<Parameters<Banco['transaction']>[0]>[0];

export function criarBanco(url: string): { banco: Banco; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  const banco = drizzle(pool, { schema: esquema, casing: 'snake_case' });
  return { banco, pool };
}

export interface Contexto {
  igrejaId?: string;
  usuarioId?: string;
}

/**
 * Roda `fn` numa transação com a igreja e o usuário definidos para o RLS.
 * `set_config(..., true)` vale só dentro da transação, então uma conexão devolvida ao
 * pool nunca leva o contexto de uma igreja para o pedido seguinte.
 * Sem igreja definida, o RLS só deixa ver o catálogo público.
 */
export async function comContexto<T>(banco: Banco, ctx: Contexto, fn: (tx: Transacao) => Promise<T>): Promise<T> {
  return banco.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.igreja_id', ${ctx.igrejaId ?? ''}, true),
                                set_config('app.usuario_id', ${ctx.usuarioId ?? ''}, true)`);
    return fn(tx);
  });
}
