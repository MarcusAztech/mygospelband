import type { LinkMusica, ParteMapa } from '@mgb/contratos';
import { boolean, integer, jsonb, pgEnum, pgTable, smallint, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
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
  /** Momento do culto ou assunto (lista fechada em contratos: TEMAS). */
  temas: text().array().notNull().default(sql`'{}'::text[]`),
  /** De onde veio a música e quem liberou (exigência de direitos, p10). */
  origemDeclarada: text().notNull(),
  licenca: text(),
  impressaoDigital: text(),
  ...carimbos,
});

/**
 * Versões de uma música que a igreja toca (gravação de referência, tom, andamento, links e mapa).
 * A música pode ser do catálogo público; a versão é sempre da igreja.
 */
export const musicaVersoes = pgTable('musica_versoes', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  interprete: text(),
  tom: text(),
  bpm: integer(),
  compasso: text(),
  duracaoSegundos: integer(),
  links: jsonb().$type<LinkMusica[]>().notNull().default([]),
  mapa: jsonb().$type<ParteMapa[]>().notNull().default([]),
  observacoes: text(),
  principal: boolean().notNull().default(false),
  ...carimbos,
}, (t) => [uniqueIndex('musica_versoes_principal').on(t.igrejaId, t.musicaId).where(sql`${t.principal}`)]);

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
