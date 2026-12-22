import { sql } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id, instrumento } from './comum.js';
import { igrejas, membros, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * "Quero entrar neste ministério": a pessoa da igreja pede, a liderança aceita (e ela entra em ministerio_membros) ou recusa.
 * RLS (migração 0062): cada um vê e cancela o seu; a liderança vê e decide todos.
 */
export const pedidosMinisterio = pgTable('pedidos_ministerio', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  instrumentos: instrumento().array().notNull().default(sql`'{}'`),
  recado: text(),
  /** pendente | aceito | recusado */
  estado: text().notNull().default('pendente'),
  decididoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  decididoEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [
  uniqueIndex('pedidos_ministerio_um_pendente').on(t.ministerioId, t.membroId).where(sql`estado = 'pendente'`),
  index('pedidos_ministerio_igreja_id_idx').on(t.igrejaId),
  index('pedidos_ministerio_membro_id_idx').on(t.membroId),
]);
