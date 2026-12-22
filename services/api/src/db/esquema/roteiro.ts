import { index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas } from './igreja.js';
import { cultos } from './ministerio.js';

/** Momentos do culto que não são música (abertura, oração, palavra…), na ordem do roteiro. */
export const roteiroMomentos = pgTable('roteiro_momentos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  cultoId: uuid().notNull().references(() => cultos.id, { onDelete: 'cascade' }),
  /** Quantas músicas do repertório vêm antes deste momento. */
  posicao: integer().notNull().default(0),
  ordem: integer().notNull(),
  titulo: text().notNull(),
  duracaoMin: integer(),
  responsavel: text(),
  notas: text(),
  /** Texto que vai para o telão neste momento. */
  telao: text(),
  ...carimbos,
}, (t) => [index('roteiro_momentos_culto_id_idx').on(t.cultoId), index('roteiro_momentos_igreja_id_idx').on(t.igrejaId)]);
