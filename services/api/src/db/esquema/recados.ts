import { boolean, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas } from './igreja.js';
import { usuarios } from './identidade.js';

/** Recado da liderança para a igreja (mural). Quem escreveu pode sair da igreja; o recado fica. */
export const recados = pgTable('recados', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  autorId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  texto: text().notNull(),
  /** Fixado fica no topo do mural e na tela Hoje. */
  fixado: boolean().notNull().default(false),
  ...carimbos,
}, (t) => [index('recados_igreja_id_idx').on(t.igrejaId)]);
