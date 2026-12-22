import { check, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { carimbos, id } from './comum.js';
import { usuarios } from './identidade.js';

/**
 * Aparelhos que aceitaram notificação push (Web Push). Cada pessoa vê e apaga só os seus;
 * a inscrição e a leitura pelo serviço de avisos passam por funções do banco (migração 0045).
 */
export const inscricoesPush = pgTable('inscricoes_push', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  endpoint: text().notNull().unique('inscricoes_push_endpoint'),
  p256dh: text().notNull(),
  auth: text().notNull(),
  /** "Chrome no Android", para a pessoa reconhecer o aparelho. */
  aparelho: text(),
  ...carimbos,
}, (t) => [index('inscricoes_push_usuario_id_idx').on(t.usuarioId)]);

/** Par de chaves VAPID do servidor, criado na primeira vez que a API sobe. Tabela fechada. */
export const pushChaves = pgTable('push_chaves', {
  id: integer().primaryKey().default(1),
  publica: text().notNull(),
  privada: text().notNull(),
  ...carimbos,
}, () => [check('push_chaves_uma', sql`id = 1`)]);
