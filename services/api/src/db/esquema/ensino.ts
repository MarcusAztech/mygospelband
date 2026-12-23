import type { AvaliacaoExercicio } from '@mgb/contratos';
import { boolean, check, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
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
  /** Revisão espaçada: o dia em que a aula volta e o intervalo que levou até ele. Nulos até concluir. */
  revisarEm: date({ mode: 'string' }),
  intervaloDias: integer(),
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

/** Cada prática terminada, de aula ou de música: alimenta a meta do dia, a sequência e as conquistas. */
export const praticas = pgTable('praticas', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  /** Dia em São Paulo. */
  dia: date({ mode: 'string' }).notNull(),
  instrumento: instrumento().notNull(),
  /** Nulo quando foi o treino de uma música; os detalhes dele ficam em treinos_musica, da igreja. */
  aulaId: text(),
  /** A aula estava no prazo de revisão. */
  revisao: boolean().notNull().default(false),
  /** Passou uma música do começo ao fim. */
  inteira: boolean().notNull().default(false),
  nota: integer().notNull(),
  minutos: integer().notNull(),
  /** O código que o aparelho deu a este resultado, para o envio repetido não contar duas vezes. */
  envioId: uuid(),
  /** Como o app avaliou cada exercício e o que a pessoa contestou. */
  avaliacoes: jsonb().$type<AvaliacaoExercicio[]>().notNull().default([]),
  ...carimbos,
}, (t) => [index('praticas_usuario_dia').on(t.usuarioId, t.dia), uniqueIndex('praticas_envio').on(t.usuarioId, t.envioId)]);

/** Um minuto trocando entre dois acordes. Uma linha por par, com `de` antes de `para` na ordem do alfabeto. */
export const trocasAcordes = pgTable('trocas_acordes', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  de: text().notNull(),
  para: text().notNull(),
  recorde: integer().notNull(),
  ultima: integer().notNull(),
  vezes: integer().notNull(),
  ...carimbos,
}, (t) => [
  uniqueIndex('trocas_acordes_par').on(t.usuarioId, t.de, t.para),
  check('trocas_acordes_valores', sql`${t.ultima} between 0 and ${t.recorde} and ${t.vezes} > 0`),
]);

export const metasPratica = pgTable('metas_pratica', {
  usuarioId: uuid().primaryKey().references(() => usuarios.id, { onDelete: 'cascade' }),
  minutos: integer().notNull(),
  /** Hora do lembrete no celular, em São Paulo; nula é desligado. */
  lembreteHora: integer(),
  /** Último dia em que o lembrete saiu, para não repetir. */
  lembradoEm: date({ mode: 'string' }),
  ...carimbos,
}, (t) => [
  check('metas_pratica_minutos', sql`${t.minutos} between 10 and 30`),
  check('metas_pratica_lembrete_hora', sql`${t.lembreteHora} between 6 and 22`),
]);

/** Uma linha por pergunta ao professor de IA: serve para os limites e o custo. A pergunta e a resposta não são guardadas. */
export const professorUsos = pgTable('professor_usos', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  /** Dia em São Paulo. */
  dia: date({ mode: 'string' }).notNull(),
  /** Zero enquanto a resposta não chega. */
  tokensEntrada: integer().notNull().default(0),
  tokensSaida: integer().notNull().default(0),
  ...carimbos,
}, (t) => [index('professor_usos_dia_usuario').on(t.dia, t.usuarioId)]);

/** Alguém avisou que uma aula tem erro. O conteúdo é do repositório: quem revisa lê, corrige lá e fecha o aviso aqui. */
export const avisosAula = pgTable('avisos_aula', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  aulaId: text().notNull(),
  texto: text().notNull(),
  resolvidoEm: timestamp({ withTimezone: true }),
  resposta: text(),
  ...carimbos,
}, (t) => [uniqueIndex('avisos_aula_um_aberto').on(t.usuarioId, t.aulaId).where(sql`${t.resolvidoEm} is null`)]);
