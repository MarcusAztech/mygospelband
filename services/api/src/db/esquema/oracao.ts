import { boolean, index, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Pedidos de oração do ministério. Quem é do ministério vê; "só a liderança" fica entre quem pediu e a liderança.
 * Some junto com a conta de quem pediu e é apagado depois de 30 dias (apagarOracoesAntigas). RLS na migração 0095.
 */
export const pedidosOracao = pgTable('pedidos_oracao', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  autorId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  texto: text().notNull(),
  soLideranca: boolean().notNull().default(false),
  /** Quem pediu marca quando a oração foi respondida (agradecer). */
  respondidoEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [
  index('pedidos_oracao_igreja_id_idx').on(t.igrejaId),
  index('pedidos_oracao_ministerio_id_idx').on(t.ministerioId),
  index('pedidos_oracao_autor_id_idx').on(t.autorId),
  index('pedidos_oracao_criado_em_idx').on(t.criadoEm),
]);

/** "Orei": quem orou por cada pedido. */
export const oracoesFeitas = pgTable('oracoes_feitas', {
  pedidoId: uuid().notNull().references(() => pedidosOracao.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.pedidoId, t.usuarioId] }),
  index('oracoes_feitas_igreja_id_idx').on(t.igrejaId),
  index('oracoes_feitas_usuario_id_idx').on(t.usuarioId),
]);
