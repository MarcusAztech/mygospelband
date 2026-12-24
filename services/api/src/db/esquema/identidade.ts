import { boolean, check, date, index, integer, jsonb, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { carimbos, id, instrumento } from './comum.js';
export { instrumento } from './comum.js';
import { igrejas } from './igreja.js';

export const usuarios = pgTable('usuarios', {
  id: id(),
  nome: text().notNull(),
  email: text().notNull(),
  nascimento: date(),
  /** Aniversário que a pessoa quis mostrar à igreja: só "MM-DD", sem o ano. Nulo = não mostra. */
  aniversario: text(),
  /** Menor de 16: exige consentimento do responsável e fica fora de busca, mapa e cachê (ADR 0003). */
  eMenor: boolean().notNull().default(false),
  /** Avatar em pixel art gerado no aparelho a partir da foto (a foto não sai do aparelho). Formato em contratos. */
  avatar: text(),
  /** Recebe por e-mail os avisos da escala (escalado e lembrete). Desliga no Perfil ou pelo link do e-mail. */
  avisosEmail: boolean().notNull().default(true),
  /** Grupos de notificação que a pessoa não quer no celular (escala, lideranca, conversa, estudo). */
  pushSilenciados: text().array().notNull().default(sql`'{}'`),
  /** Idioma em que a pessoa usa o app (pt, es, en): os avisos e e-mails saem nele. */
  idioma: text().notNull().default('pt'),
  /** Versão do link da agenda (.ics); nula ou negativa = desligada. Sempre cresce em módulo, então um link antigo nunca volta a valer. */
  agendaVersao: integer(),
  /** Extensão da voz em notas MIDI. A igreja só recebe o tom sugerido, nunca estas notas. */
  vozGrave: smallint(),
  vozAguda: smallint(),
  acessibilidade: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  ...carimbos,
}, (t) => [uniqueIndex('usuarios_email_unico').on(sql`lower(${t.email})`),
  check('usuarios_idioma', sql`${t.idioma} in ('pt', 'es', 'en')`),
  check('usuarios_voz', sql`(${t.vozGrave} is null) = (${t.vozAguda} is null) and ${t.vozGrave} < ${t.vozAguda}`)]);

export const consentimentos = pgTable('consentimentos', {
  id: id(),
  menorId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  responsavelNome: text().notNull(),
  responsavelContato: text().notNull(),
  autoriza: jsonb().$type<Record<string, boolean>>().notNull(),
  aceitoEm: timestamp({ withTimezone: true }),
  /** O responsável retirou a autorização. A linha fica, como registro. */
  retiradoEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [uniqueIndex('consentimentos_um_valendo').on(t.menorId).where(sql`${t.aceitoEm} is not null and ${t.retiradoEm} is null`)]);

export const perfisMusicais = pgTable('perfis_musicais', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  instrumento: instrumento().notNull(),
  nivel: integer().notNull().default(1),
  extensaoVocal: text(),
  meta: text(),
  ...carimbos,
}, (t) => [uniqueIndex('perfis_musicais_usuario_instrumento').on(t.usuarioId, t.instrumento)]);

export const sessoes = pgTable('sessoes', {
  id: id(),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  tokenHash: text().notNull().unique(),
  aparelho: text(),
  expiraEm: timestamp({ withTimezone: true }).notNull(),
  ...carimbos,
});

/** Tokens de API e MCP. Na F1 todo token é só leitura (ADR 0001). */
export const tokensApi = pgTable('tokens_api', {
  id: id(),
  donoId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  hash: text().notNull().unique(),
  escopos: text().array().notNull().default(sql`'{}'::text[]`),
  soLeitura: boolean().notNull().default(true),
  expiraEm: timestamp({ withTimezone: true }),
  ...carimbos,
});

/**
 * Códigos de login por e-mail (6 dígitos, valem 10 minutos, até 5 tentativas).
 * Só o hash fica guardado. O app não acessa esta tabela: usa as funções mgb_login_* (migração 0004).
 */
export const codigosLogin = pgTable('codigos_login', {
  id: id(),
  email: text().notNull(),
  hash: text().notNull(),
  tentativas: integer().notNull().default(0),
  usadoEm: timestamp({ withTimezone: true }),
  expiraEm: timestamp({ withTimezone: true }).notNull(),
  ...carimbos,
}, (t) => [index('codigos_login_email').on(sql`lower(${t.email})`, t.criadoEm)]);
