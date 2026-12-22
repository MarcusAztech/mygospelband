import { sql } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { usuarios } from './identidade.js';
import { igrejas, membros } from './igreja.js';

/**
 * Aula que a liderança indicou a um membro. Só a liderança cria e retira; quem recebeu lê a sua.
 * `feitaEm` é marcado pela função mgb_aula_indicada_feita quando a pessoa passa na aula.
 */
export const aulasIndicadas = pgTable('aulas_indicadas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  indicadaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  aulaId: text().notNull(),
  recado: text(),
  feitaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [
  uniqueIndex('aulas_indicadas_uma_aberta').on(t.membroId, t.aulaId).where(sql`${t.feitaEm} is null`),
  index('aulas_indicadas_igreja_id_idx').on(t.igrejaId),
]);
