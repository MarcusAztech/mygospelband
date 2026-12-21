import { boolean, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id, instrumento } from './comum.js';
import { usuarios } from './identidade.js';

/*
 * As trilhas, módulos e aulas da F1 ficam no repositório (services/api/src/conteudo),
 * versionados e com licença CC BY-SA. No banco fica só o que é de cada pessoa.
 * Quando professores e a comunidade publicarem aulas (F3), entram as tabelas de conteúdo.
 */

export const progressoAulas = pgTable('progresso_aulas', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  /** Id estável da aula no conteúdo do repositório, ex.: "teclado-1-1". */
  aulaId: text().notNull(),
  melhorNota: integer().notNull(),
  tentativas: integer().notNull().default(1),
  concluida: boolean().notNull().default(false),
  concluidaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [uniqueIndex('progresso_aulas_usuario_aula').on(t.usuarioId, t.aulaId)]);

export const nivelamentos = pgTable('nivelamentos', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  instrumento: instrumento().notNull(),
  respostas: jsonb().notNull(),
  nivelSugerido: integer().notNull(),
  ...carimbos,
});
