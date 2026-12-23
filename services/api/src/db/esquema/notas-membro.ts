import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, membros } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Notas da liderança sobre uma pessoa da igreja ("prefere domingo à noite", "está aprendendo baixo").
 * Só a liderança lê e escreve, e a própria pessoa não vê as notas sobre ela (RLS, migração 0079).
 */
export const notasMembro = pgTable('notas_membro', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  autorId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  texto: text().notNull(),
  ...carimbos,
}, (t) => [
  index('notas_membro_membro_id_idx').on(t.membroId),
  index('notas_membro_igreja_id_idx').on(t.igrejaId),
]);
