import { index, integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Primeiros passos no ministério (ex.: "Conhecer o repertório", "Ir a um ensaio"): a liderança define; cada pessoa marca os seus.
 * RLS (migração 0104): lê quem é do ministério ou da liderança; cria, muda e apaga só a liderança.
 */
export const ministerioPassos = pgTable('ministerio_passos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  titulo: text().notNull(),
  ordem: integer().notNull().default(0),
  ...carimbos,
}, (t) => [
  index('ministerio_passos_igreja_id_idx').on(t.igrejaId),
  index('ministerio_passos_ministerio_id_idx').on(t.ministerioId),
]);

/**
 * Quem já fez cada passo. Some com a conta e com o passo.
 * RLS (migração 0104): a pessoa vê, marca e desmarca os seus; a liderança do ministério só vê.
 */
export const ministerioPassosFeitos = pgTable('ministerio_passos_feitos', {
  passoId: uuid().notNull().references(() => ministerioPassos.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  feitoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.passoId, t.usuarioId] }),
  index('ministerio_passos_feitos_usuario_id_idx').on(t.usuarioId),
  index('ministerio_passos_feitos_ministerio_id_idx').on(t.ministerioId),
  index('ministerio_passos_feitos_igreja_id_idx').on(t.igrejaId),
]);
