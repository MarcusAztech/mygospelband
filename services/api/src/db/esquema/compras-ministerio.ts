import { date, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Lista de compras do ministério (cordas, pilhas, cabos…): quem é do ministério pede; a liderança aprova, recusa e marca como comprado.
 * RLS (migração 0109): lê quem é do ministério ou da liderança; pede quem é do ministério (em nome próprio, como "pedido");
 * a liderança muda e apaga; quem pediu apaga o próprio enquanto está "pedido".
 */
export const ministerioCompras = pgTable('ministerio_compras', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  item: text().notNull(),
  quantidade: integer().notNull().default(1),
  /** Valor estimado em centavos (opcional). */
  valorCentavos: integer(),
  /** Para que serve ou onde comprar. */
  motivo: text(),
  /** pedido | aprovado | comprado | recusado */
  estado: text().notNull().default('pedido'),
  pedidoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  decididoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  compradoEm: date({ mode: 'string' }),
  ...carimbos,
}, (t) => [
  index('ministerio_compras_igreja_id_idx').on(t.igrejaId),
  index('ministerio_compras_ministerio_id_idx').on(t.ministerioId),
  index('ministerio_compras_pedido_por_idx').on(t.pedidoPor),
  index('ministerio_compras_decidido_por_idx').on(t.decididoPor),
]);
