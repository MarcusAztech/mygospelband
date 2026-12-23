import { sql } from 'drizzle-orm';
import { boolean, index, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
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
  /** Quando quem escreveu mudou o texto pela última vez (migração 0083: só quem escreveu muda o texto). */
  editadaEm: timestamp({ withTimezone: true }),
  /** Mensagem a que esta responde (a FK para a própria tabela está na migração 0081, ON DELETE SET NULL). */
  respostaAId: uuid(),
  ...carimbos,
}, (t) => [index('conversa_mensagens_ministerio_idx').on(t.ministerioId, t.criadoEm), index('conversa_mensagens_igreja_id_idx').on(t.igrejaId)]);

/**
 * Mensagem denunciada. Guarda o texto da hora da denúncia: quem escreveu pode apagar depois, e a liderança ainda precisa ver.
 * Quem denunciou só vê a própria denúncia; a liderança vê o que foi denunciado, sem o nome de quem denunciou.
 */
export const conversaDenuncias = pgTable('conversa_denuncias', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  mensagemId: uuid().notNull().references(() => conversaMensagens.id, { onDelete: 'cascade' }),
  denuncianteId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  texto: text().notNull(),
  motivo: text(),
  resolvidaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [uniqueIndex('conversa_denuncias_unica').on(t.mensagemId, t.denuncianteId), index('conversa_denuncias_igreja_id_idx').on(t.igrejaId), index('conversa_denuncias_denunciante_id_idx').on(t.denuncianteId)]);

/** Quem eu não quero ouvir na conversa, nesta igreja. A outra pessoa não fica sabendo. */
export const conversaSilenciados = pgTable('conversa_silenciados', {
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  silenciadoId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.igrejaId, t.usuarioId, t.silenciadoId] }), index('conversa_silenciados_usuario_id_idx').on(t.usuarioId), index('conversa_silenciados_silenciado_id_idx').on(t.silenciadoId)]);

/** Reação numa mensagem (um emoji por pessoa, de uma lista curta; o CHECK está na migração 0080). Quem lê a conversa vê quem reagiu. */
export const conversaReacoes = pgTable('conversa_reacoes', {
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  mensagemId: uuid().notNull().references(() => conversaMensagens.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  emoji: text().notNull(),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.mensagemId, t.usuarioId, t.emoji] }), index('conversa_reacoes_igreja_id_idx').on(t.igrejaId), index('conversa_reacoes_usuario_id_idx').on(t.usuarioId)]);

/** Mensagens que a pessoa guardou para achar depois (só ela vê; RLS na migração 0092). */
export const conversaSalvas = pgTable('conversa_salvas', {
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  mensagemId: uuid().notNull().references(() => conversaMensagens.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.mensagemId, t.usuarioId] }), index('conversa_salvas_igreja_id_idx').on(t.igrejaId), index('conversa_salvas_usuario_id_idx').on(t.usuarioId)]);

/** Enquete numa mensagem da conversa: o texto da mensagem é a pergunta; de 2 a 6 opções (RLS e CHECK na migração 0084). */
export const conversaEnquetes = pgTable('conversa_enquetes', {
  mensagemId: uuid().primaryKey().references(() => conversaMensagens.id, { onDelete: 'cascade' }),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  opcoes: text().array().notNull().default(sql`'{}'::text[]`),
  /** Cada pessoa pode marcar mais de uma opção. */
  multipla: boolean().notNull().default(false),
  /** Encerrada por quem fez a enquete ou pela liderança: ninguém mais vota (migração 0085). */
  encerradaEm: timestamp({ withTimezone: true }),
  /** Prazo: passou dessa hora, a enquete fecha sozinha (migração 0089). Reabrir tira o prazo. */
  encerraEm: timestamp({ withTimezone: true }),
  /** Quando saiu o lembrete automático de "fecha logo" para quem não votou (migração 0091). Mudar o prazo zera. */
  lembreteAutoEm: timestamp({ withTimezone: true }),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('conversa_enquetes_igreja_id_idx').on(t.igrejaId)]);

/** Voto numa enquete: a opção é a posição na lista (0 = a primeira). Quem lê a conversa vê quem votou em quê. */
export const conversaVotos = pgTable('conversa_votos', {
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  mensagemId: uuid().notNull().references(() => conversaEnquetes.mensagemId, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  opcao: smallint().notNull(),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.mensagemId, t.usuarioId, t.opcao] }), index('conversa_votos_igreja_id_idx').on(t.igrejaId), index('conversa_votos_usuario_id_idx').on(t.usuarioId)]);
