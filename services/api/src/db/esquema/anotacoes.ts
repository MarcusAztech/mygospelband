import { index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { musicas } from './catalogo.js';
import { usuarios } from './identidade.js';
import { igrejas } from './igreja.js';

/** O que cada pessoa escreve para si sobre a música. A RLS só mostra para quem escreveu. */
export const anotacoesMusica = pgTable('anotacoes_musica', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  texto: text().notNull(),
  ...carimbos,
}, (t) => [
  uniqueIndex('anotacoes_musica_pessoa_musica').on(t.usuarioId, t.igrejaId, t.musicaId),
  index('anotacoes_musica_musica_id_idx').on(t.musicaId), index('anotacoes_musica_igreja_id_idx').on(t.igrejaId),
]);

/** O que cada pessoa escreve para si numa aula. A aula fica no repositório; aqui vai só o id dela. */
export const anotacoesAula = pgTable('anotacoes_aula', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  aulaId: text().notNull(),
  texto: text().notNull(),
  ...carimbos,
}, (t) => [uniqueIndex('anotacoes_aula_pessoa_aula').on(t.usuarioId, t.aulaId)]);
