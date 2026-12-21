import { pgEnum, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { carimbos, id, instrumento } from './comum.js';
import { usuarios } from './identidade.js';

/** A igreja é o inquilino: toda tabela da igreja tem igreja_id e RLS. */
export const igrejas = pgTable('igrejas', {
  id: id(),
  nome: text().notNull(),
  subdominio: text().notNull().unique(),
  /** 1 = comunidade (código aberto), 2 = self-host, 3 = hospedado. */
  hospedagem: smallint().notNull().default(3),
  plano: text().notNull().default('essencial'),
  /** Cor de destaque da igreja (#RRGGBB), tirada da logo no app; o app usa como tema. */
  cor: text(),
  ...carimbos,
});

export const papelMembro = pgEnum('papel_membro', ['lider', 'musico', 'aluno', 'professor', 'admin']);

export const ministerios = pgTable('ministerios', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  liderId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  ...carimbos,
});

export const bandas = pgTable('bandas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  ...carimbos,
});

export const membros = pgTable('membros', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  ministerioId: uuid().references(() => ministerios.id, { onDelete: 'set null' }),
  papel: papelMembro().notNull().default('musico'),
  instrumentos: instrumento().array().notNull().default(sql`'{}'`),
  ...carimbos,
}, (t) => [uniqueIndex('membros_igreja_usuario').on(t.igrejaId, t.usuarioId)]);

export const convites = pgTable('convites', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  codigo: text().notNull().unique(),
  papel: papelMembro().notNull().default('musico'),
  expiraEm: timestamp({ withTimezone: true }).notNull(),
  ...carimbos,
});
