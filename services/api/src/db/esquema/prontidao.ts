import { index, pgEnum, pgTable, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, membros } from './igreja.js';
import { musicas } from './catalogo.js';

/** Quem não começou não tem linha. */
export const estadoPreparo = pgEnum('estado_preparo', ['treinando', 'pronta']);

/** Como cada membro está em cada música. Vale para todos os cultos em que a música aparece. */
export const preparos = pgTable('preparos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  estado: estadoPreparo().notNull(),
  ...carimbos,
}, (t) => [uniqueIndex('preparos_membro_musica').on(t.membroId, t.musicaId), index('preparos_musica_id_idx').on(t.musicaId)]);
