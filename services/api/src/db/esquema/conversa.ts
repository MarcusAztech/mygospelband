import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Conversa do ministério: só quem é do ministério (e a liderança da igreja) lê e escreve (RLS, migração 0051).
 * Apagar só esconde o texto (apagada_em), para a conversa não perder o fio.
 */
export const conversaMensagens = pgTable('conversa_mensagens', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  autorId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  texto: text().notNull(),
  apagadaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [index('conversa_mensagens_ministerio_idx').on(t.ministerioId, t.criadoEm), index('conversa_mensagens_igreja_id_idx').on(t.igrejaId)]);
