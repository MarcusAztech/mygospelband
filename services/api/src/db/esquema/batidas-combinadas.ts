import { index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { musicas } from './catalogo.js';
import { carimbos, id } from './comum.js';
import { igrejas } from './igreja.js';

/** A batida ou levada que a liderança combinou para a música, por instrumento. Quem é da igreja lê; só a liderança escreve (RLS). */
export const batidasCombinadas = pgTable('batidas_combinadas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  instrumento: text().notNull(),
  /** Id em conteudo/batidas.ts. */
  batidaId: text().notNull(),
  ...carimbos,
}, (t) => [
  uniqueIndex('batidas_combinadas_uma').on(t.igrejaId, t.musicaId, t.instrumento),
  index('batidas_combinadas_musica_id_idx').on(t.musicaId),
]);
