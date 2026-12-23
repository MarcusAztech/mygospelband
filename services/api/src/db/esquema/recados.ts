import { boolean, index, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/** Recado da liderança para a igreja (mural). Quem escreveu pode sair da igreja; o recado fica. */
export const recados = pgTable('recados', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  autorId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  texto: text().notNull(),
  /** Fixado fica no topo do mural e na tela Hoje. */
  fixado: boolean().notNull().default(false),
  /** Recado agendado: só a liderança vê antes desta hora (RLS na migração 0087). Nulo = publicado ao criar. */
  publicarEm: timestamp({ withTimezone: true }),
  /** Falta mandar o push (e o e-mail, se `avisoEmail`) quando chegar a hora. */
  avisoPendente: boolean().notNull().default(false),
  avisoEmail: boolean().notNull().default(false),
  /** Recado só para um ministério: só quem é dele (e a liderança) vê e recebe o aviso (RLS na migração 0090). Nulo = a igreja toda. */
  ministerioId: uuid().references(() => ministerios.id, { onDelete: 'cascade' }),
  ...carimbos,
}, (t) => [index('recados_igreja_id_idx').on(t.igrejaId), index('recados_ministerio_id_idx').on(t.ministerioId)]);

/** Quem já abriu cada recado do mural. A pessoa marca só a própria leitura; a liderança vê a de todos. */
export const recadosLidos = pgTable('recados_lidos', {
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  recadoId: uuid().notNull().references(() => recados.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  lidoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.recadoId, t.usuarioId] }),
  index('recados_lidos_igreja_id_idx').on(t.igrejaId),
  index('recados_lidos_usuario_id_idx').on(t.usuarioId),
]);

/** Reação num recado do mural (mesma lista curta de emojis da conversa; CHECK e RLS na migração 0086). Quem lê o mural vê quem reagiu. */
export const recadosReacoes = pgTable('recados_reacoes', {
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  recadoId: uuid().notNull().references(() => recados.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  emoji: text().notNull(),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.recadoId, t.usuarioId, t.emoji] }),
  index('recados_reacoes_igreja_id_idx').on(t.igrejaId),
  index('recados_reacoes_usuario_id_idx').on(t.usuarioId),
]);
