import { index, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, membros } from './igreja.js';
import { usuarios } from './identidade.js';

/** A liderança pede que todos marquem os dias em que não podem num mês, até um prazo. Um por mês. */
export const pedidosDisponibilidade = pgTable('pedidos_disponibilidade', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  /** Mês pedido, "2027-01". */
  mes: text().notNull(),
  prazo: timestamp({ withTimezone: true }).notNull(),
  autorId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  ...carimbos,
}, (t) => [unique('pedidos_disponibilidade_mes').on(t.igrejaId, t.mes)]);

/** Quem já disse "terminei de marcar" (ou "posso em todos") para o pedido. */
export const respostasDisponibilidade = pgTable('respostas_disponibilidade', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  pedidoId: uuid().notNull().references(() => pedidosDisponibilidade.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  ...carimbos,
}, (t) => [unique('respostas_disponibilidade_uma').on(t.pedidoId, t.membroId), index('respostas_disponibilidade_pedido_idx').on(t.pedidoId)]);
