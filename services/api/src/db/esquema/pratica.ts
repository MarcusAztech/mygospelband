import { jsonb, pgEnum, pgTable, real, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas } from './igreja.js';
import { usuarios } from './identidade.js';
import { musicas } from './catalogo.js';

export const sessoesPratica = pgTable('sessoes_pratica', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  musicaId: uuid().references(() => musicas.id, { onDelete: 'set null' }),
  /** Aula ainda sem tabela: trilhas, módulos e aulas entram num PR próprio. */
  aulaId: uuid(),
  /** Ex.: "midi:Yamaha PSR-E373" ou "microfone:Moto G54". */
  aparelho: text(),
  ...carimbos,
});

/** Cada tentativa avaliada pelo motor. Partição por mês fica para quando houver volume. */
export const tentativas = pgTable('tentativas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  sessaoId: uuid().notNull().references(() => sessoesPratica.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  afinacaoCents: real(),
  ritmoMs: real(),
  andamento: real(),
  trechosComErro: jsonb().$type<unknown[]>().notNull().default([]),
  versaoMotor: text().notNull(),
  ...carimbos,
});

export const resultadoContestacao = pgEnum('resultado_contestacao', ['aberta', 'aceita', 'recusada']);

/** Contestação de nota: a taxa precisa ficar abaixo de 5% (p10). */
export const contestacoes = pgTable('contestacoes', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  tentativaId: uuid().notNull().references(() => tentativas.id, { onDelete: 'cascade' }),
  motivo: text().notNull(),
  resultado: resultadoContestacao().notNull().default('aberta'),
  ...carimbos,
});
