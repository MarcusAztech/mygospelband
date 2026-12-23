import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Caixinha de sugestões do ministério: quem é do ministério manda, a liderança lê.
 * Anônima = autor_id nulo (nem a liderança nem o banco sabem quem mandou).
 * RLS (migração 0094): cada um vê as suas com nome; a liderança da igreja e quem lidera o ministério veem todas e marcam como lidas.
 */
export const ministerioSugestoes = pgTable('ministerio_sugestoes', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  autorId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  texto: text().notNull(),
  lidaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [
  index('ministerio_sugestoes_igreja_id_idx').on(t.igrejaId),
  index('ministerio_sugestoes_ministerio_id_idx').on(t.ministerioId),
  index('ministerio_sugestoes_autor_id_idx').on(t.autorId),
]);
