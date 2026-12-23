import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { cultos } from './ministerio.js';
import { usuarios } from './identidade.js';

/**
 * "Obrigado" a quem serviu no ministério (ex.: "Valeu por segurar o som no domingo!"), visível para o ministério.
 * RLS (migração 0110): lê quem é do ministério ou da liderança; agradece quem é do ministério, em nome próprio, a outra pessoa
 * do ministério; quem recebeu marca como visto; apaga quem escreveu ou a liderança.
 */
export const ministerioObrigados = pgTable('ministerio_obrigados', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  deId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  paraId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  /** Encontro a que o obrigado se refere (opcional). */
  cultoId: uuid().references(() => cultos.id, { onDelete: 'set null' }),
  texto: text().notNull(),
  /** Quando quem recebeu viu. */
  vistoEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [
  index('ministerio_obrigados_igreja_id_idx').on(t.igrejaId),
  index('ministerio_obrigados_ministerio_id_idx').on(t.ministerioId),
  index('ministerio_obrigados_de_id_idx').on(t.deId),
  index('ministerio_obrigados_para_id_idx').on(t.paraId),
  index('ministerio_obrigados_culto_id_idx').on(t.cultoId),
]);
