import { date, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Metas do ministério (ex.: "Aprender 4 músicas novas até março"): a liderança cria e avança; quem é do ministério acompanha.
 * RLS (migração 0097): lê quem é do ministério ou da liderança; cria, muda e apaga só a liderança.
 */
export const ministerioMetas = pgTable('ministerio_metas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  titulo: text().notNull(),
  total: integer().notNull().default(1),
  feitos: integer().notNull().default(0),
  prazo: date({ mode: 'string' }),
  criadoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  concluidaEm: timestamp({ withTimezone: true }),
  /** Dia em que a liderança foi lembrada do prazo chegando (migração 0107). */
  lembradaEm: date({ mode: 'string' }),
  ...carimbos,
}, (t) => [
  index('ministerio_metas_igreja_id_idx').on(t.igrejaId),
  index('ministerio_metas_ministerio_id_idx').on(t.ministerioId),
  index('ministerio_metas_criado_por_idx').on(t.criadoPor),
]);
