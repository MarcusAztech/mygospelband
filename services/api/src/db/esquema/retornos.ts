import { index, pgTable, smallint, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas } from './igreja.js';
import { usuarios } from './identidade.js';
import { cultos } from './ministerio.js';

/**
 * "Como foi o encontro": cada pessoa que tocou deixa uma nota (1 a 3) e, se quiser, o que funcionou e o que melhorar.
 * Cada um lê e muda o seu; a liderança lê todos (RLS, migração 0052). Quem pode escrever (estar na escala, depois
 * do encontro, até 14 dias) a rota confere.
 */
export const cultoRetornos = pgTable('culto_retornos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  cultoId: uuid().notNull().references(() => cultos.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  nota: smallint().notNull(),
  funcionou: text(),
  melhorar: text(),
  ...carimbos,
}, (t) => [
  uniqueIndex('culto_retornos_unico').on(t.cultoId, t.usuarioId),
  index('culto_retornos_igreja_id_idx').on(t.igrejaId),
  index('culto_retornos_usuario_id_idx').on(t.usuarioId),
]);
