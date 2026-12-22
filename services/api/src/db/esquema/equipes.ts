import { index, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';

/** Pessoa e função dentro de uma equipe fixa. */
export interface ItemEquipe { membroId: string; funcao: string }

/** Equipe fixa da escala ("Equipe A", "Time do domingo"): escala o time inteiro com um toque. */
export const equipes = pgTable('equipes', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().references(() => ministerios.id, { onDelete: 'set null' }),
  nome: text().notNull(),
  /** Quem e em quê. Quem sai da igreja some na leitura (o membro não existe mais). */
  itens: jsonb().$type<ItemEquipe[]>().notNull().default([]),
  ...carimbos,
}, (t) => [index('equipes_igreja_id_idx').on(t.igrejaId)]);
