import { integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, membros, ministerios } from './igreja.js';
import { musicas, musicaVersoes } from './catalogo.js';

export const cultos = pgTable('cultos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  data: timestamp({ withTimezone: true }).notNull(),
  local: text(),
  ministerioId: uuid().references(() => ministerios.id, { onDelete: 'set null' }),
  ...carimbos,
});

export const confirmacaoEscala = pgEnum('confirmacao_escala', ['pendente', 'confirmado', 'recusado']);

export const escalas = pgTable('escalas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  cultoId: uuid().notNull().references(() => cultos.id, { onDelete: 'cascade' }),
  /** Membro da igreja; vazio quando é alguém de fora (convidado). */
  membroId: uuid().references(() => membros.id, { onDelete: 'cascade' }),
  convidadoNome: text(),
  /** WhatsApp ou e-mail do convidado de fora, para o líder chamar. */
  convidadoContato: text(),
  funcao: text().notNull(),
  tom: text(),
  confirmacao: confirmacaoEscala().notNull().default('pendente'),
  ...carimbos,
});

export const indisponibilidades = pgTable('indisponibilidades', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  inicio: timestamp({ withTimezone: true }).notNull(),
  fim: timestamp({ withTimezone: true }).notNull(),
  /** Regra de recorrência no formato RRULE (RFC 5545), quando se repete. */
  recorrencia: text(),
  ...carimbos,
});

export const repertorios = pgTable('repertorios', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  cultoId: uuid().references(() => cultos.id, { onDelete: 'set null' }),
  nome: text().notNull(),
  ...carimbos,
});

export const repertorioItens = pgTable('repertorio_itens', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  repertorioId: uuid().notNull().references(() => repertorios.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'restrict' }),
  versaoId: uuid().references(() => musicaVersoes.id, { onDelete: 'set null' }),
  ordem: integer().notNull(),
  tom: text(),
  ...carimbos,
});
