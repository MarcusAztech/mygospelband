import { index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { musicas } from './catalogo.js';
import { igrejas, membros } from './igreja.js';

/** Um membro pediu para a igreja tocar a música. Quem sai da igreja leva a sugestão junto. */
export const sugestoesMusica = pgTable('sugestoes_musica', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  recado: text(),
  ...carimbos,
}, (t) => [
  uniqueIndex('sugestoes_musica_membro_musica').on(t.membroId, t.musicaId), index('sugestoes_musica_musica_id_idx').on(t.musicaId),
  index('sugestoes_musica_igreja_id_idx').on(t.igrejaId),
]);
