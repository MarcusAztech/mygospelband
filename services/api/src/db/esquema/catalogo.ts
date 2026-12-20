import { integer, jsonb, pgEnum, pgTable, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { carimbos, id, instrumento } from './comum.js';
import { igrejas } from './igreja.js';

export const camadaMusica = pgEnum('camada_musica', ['nosso', 'comunidade', 'igreja']);

/**
 * Catálogo em três camadas. "Nosso" e "Da comunidade" não têm igreja_id (visíveis a todos);
 * "Da igreja" tem igreja_id e só aparece para aquela igreja.
 */
export const musicas = pgTable('musicas', {
  id: id(),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  camada: camadaMusica().notNull(),
  titulo: text().notNull(),
  autores: text().array().notNull().default(sql`'{}'::text[]`),
  tomOriginal: text(),
  bpm: integer(),
  /** De onde veio a música e quem liberou (exigência de direitos, p10). */
  origemDeclarada: text().notNull(),
  licenca: text(),
  impressaoDigital: text(),
  ...carimbos,
});

/** Versão da igreja: guarda só as diferenças e herda as correções da original. */
export const musicasIgreja = pgTable('musicas_igreja', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  musicaOrigemId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  diferencas: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  ...carimbos,
});

export const arranjos = pgTable('arranjos', {
  id: id(),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  instrumento: instrumento().notNull(),
  nivel: smallint().notNull().default(1),
  musicxml: text(),
  /** Acordes em graus (I, IV, V…) para transpor para o tom da igreja. */
  acordesGraus: jsonb().$type<unknown[]>(),
  versao: integer().notNull().default(1),
  ...carimbos,
});
