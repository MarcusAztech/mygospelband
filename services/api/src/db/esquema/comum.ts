import { sql } from 'drizzle-orm';
import { pgEnum, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Chave UUID v7 gerada no banco (função criada na migração 0000). */
export const id = () => uuid().primaryKey().default(sql`uuid_generate_v7()`);

/** criado_em e alterado_em em todas as tabelas (regra do banco, p11). */
export const carimbos = {
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
  alteradoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
};

export const instrumento = pgEnum('instrumento', [
  'teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria', 'outro',
]);
