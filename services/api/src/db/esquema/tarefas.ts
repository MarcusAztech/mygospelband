import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas } from './igreja.js';
import { usuarios } from './identidade.js';
import { cultos } from './ministerio.js';

/**
 * Tarefas de um encontro (levar os cabos, ligar o som...). Todo membro lê; a liderança cria e muda;
 * marcar como feita passa pela função mgb_tarefa_marcar (migração 0046), que confere quem pode.
 */
export const tarefasCulto = pgTable('tarefas_culto', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  cultoId: uuid().notNull().references(() => cultos.id, { onDelete: 'cascade' }),
  texto: text().notNull(),
  ordem: integer().notNull().default(0),
  /** Vazio = qualquer pessoa da escala pode fazer. */
  responsavelId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  feitaEm: timestamp({ withTimezone: true }),
  feitaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  ...carimbos,
}, (t) => [
  index('tarefas_culto_culto_id_idx').on(t.cultoId),
  index('tarefas_culto_igreja_id_idx').on(t.igrejaId),
  index('tarefas_culto_responsavel_id_idx').on(t.responsavelId),
]);
