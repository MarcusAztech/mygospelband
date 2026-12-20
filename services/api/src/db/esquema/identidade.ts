import { boolean, date, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { carimbos, id, instrumento } from './comum.js';
export { instrumento } from './comum.js';
import { igrejas } from './igreja.js';

export const usuarios = pgTable('usuarios', {
  id: id(),
  nome: text().notNull(),
  email: text().notNull(),
  nascimento: date(),
  /** Menor de 16: exige consentimento do responsável e fica fora de busca, mapa e cachê (ADR 0003). */
  eMenor: boolean().notNull().default(false),
  acessibilidade: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  ...carimbos,
}, (t) => [uniqueIndex('usuarios_email_unico').on(sql`lower(${t.email})`)]);

export const consentimentos = pgTable('consentimentos', {
  id: id(),
  menorId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  responsavelNome: text().notNull(),
  responsavelContato: text().notNull(),
  autoriza: jsonb().$type<Record<string, boolean>>().notNull(),
  aceitoEm: timestamp({ withTimezone: true }),
  ...carimbos,
});

export const perfisMusicais = pgTable('perfis_musicais', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  instrumento: instrumento().notNull(),
  nivel: integer().notNull().default(1),
  extensaoVocal: text(),
  meta: text(),
  ...carimbos,
}, (t) => [uniqueIndex('perfis_musicais_usuario_instrumento').on(t.usuarioId, t.instrumento)]);

export const sessoes = pgTable('sessoes', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  tokenHash: text().notNull().unique(),
  aparelho: text(),
  expiraEm: timestamp({ withTimezone: true }).notNull(),
  ...carimbos,
});

/** Tokens de API e MCP. Na F1 todo token é só leitura (ADR 0001). */
export const tokensApi = pgTable('tokens_api', {
  id: id(),
  donoId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  hash: text().notNull().unique(),
  escopos: text().array().notNull().default(sql`'{}'::text[]`),
  soLeitura: boolean().notNull().default(true),
  expiraEm: timestamp({ withTimezone: true }),
  ...carimbos,
});
