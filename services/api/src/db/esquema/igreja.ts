import { boolean, integer, jsonb, pgEnum, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { carimbos, id, instrumento } from './comum.js';
import { usuarios } from './identidade.js';

/** A igreja é o inquilino: toda tabela da igreja tem igreja_id e RLS. */
export const igrejas = pgTable('igrejas', {
  id: id(),
  nome: text().notNull(),
  subdominio: text().notNull().unique(),
  /** 1 = comunidade (código aberto), 2 = self-host, 3 = hospedado. */
  hospedagem: smallint().notNull().default(3),
  plano: text().notNull().default('essencial'),
  /** Cor de destaque da igreja (#RRGGBB), tirada da logo no app; o app usa como tema. */
  cor: text(),
  /** Versão do link da agenda da igreja (.ics); nula ou negativa = desligada. Só cresce em módulo. */
  agendaVersao: integer(),
  ...carimbos,
});

export const papelMembro = pgEnum('papel_membro', ['lider', 'musico', 'aluno', 'professor', 'admin']);

/** Encontro fixo do ministério: dia da semana (0 = domingo), hora "HH:MM" e nome (ex.: "Culto da família"), tipo e chegada em minutos antes. */
export interface Encontro { dia: number; hora: string; nome: string; tipo?: 'culto' | 'ensaio'; chegadaMin?: number | null }

export const ministerios = pgTable('ministerios', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  liderId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  descricao: text(),
  /** Onde o ministério se reúne (templo, salão, congregação…). */
  local: text(),
  encontros: jsonb().$type<Encontro[]>().notNull().default([]),
  /** Formação: banda completa, acústico, coral, louvor infantil… (texto livre com sugestões no app). */
  tipoBanda: text(),
  /** Nível esperado dos músicos: iniciante, intermediario, avancado ou misto. */
  nivel: text(),
  /** Cor do ministério no mapa (#RRGGBB). */
  cor: text(),
  /** Vagas da escala por instrumento ([{instrumento, quantidade}]); nulo = formação padrão do tipo de banda. */
  vagas: jsonb().$type<{ instrumento: string; quantidade: number }[]>(),
  /** Tarefas que entram sozinhas em cada encontro novo do ministério ("levar os cabos"). */
  tarefas: jsonb().$type<string[]>(),
  /** Recado de boas-vindas para quem entra (vai na notificação e no cartão da página do ministério). */
  boasVindas: text(),
  /** Links úteis do ministério ([{titulo, url}], só https), que a liderança edita. */
  links: jsonb().$type<{ titulo: string; url: string }[]>(),
  /** Mensagem fixada no topo da conversa do ministério (a FK para conversa_mensagens está na migração, ON DELETE SET NULL). */
  mensagemFixadaId: uuid(),
  ...carimbos,
});

/** Quem participa de cada ministério (uma pessoa pode estar em vários) e com quais instrumentos. */
export const ministerioMembros = pgTable('ministerio_membros', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  instrumentos: instrumento().array().notNull().default(sql`'{}'`),
  /** A pessoa desligou o aviso no celular da conversa deste ministério (as mensagens continuam lá). */
  conversaMuda: boolean().notNull().default(false),
  /** Aviso da conversa desligado só até esta hora (depois volta sozinho). */
  conversaMudaAte: timestamp({ withTimezone: true }),
  /** Quando a pessoa foi lembrada dos primeiros passos que faltam (migração 0107); uma vez só. */
  passosLembradoEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [uniqueIndex('ministerio_membros_unico').on(t.ministerioId, t.membroId)]);

/** Escala fixa: a pessoa tem lugar certo num instrumento em certos dias do ministério ("todo 1º domingo"). */
export const escalasFixas = pgTable('escalas_fixas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  instrumento: instrumento().notNull(),
  /** Pedaço de RRULE, igual ao dos dias fixos: FREQ=WEEKLY;BYDAY=SU ou FREQ=MONTHLY;BYDAY=1SU / -1SU. */
  recorrencia: text().notNull(),
  ...carimbos,
}, (t) => [uniqueIndex('escalas_fixas_unico').on(t.ministerioId, t.membroId, t.instrumento, t.recorrencia)]);

/** Instrumentos que a igreja tem (cada um com ícone pelo tipo). */
export const igrejaInstrumentos = pgTable('igreja_instrumentos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  instrumento: instrumento().notNull(),
  /** Nome que a igreja usa: "Teclado Yamaha", "Bateria do templo"… */
  nome: text().notNull(),
  quantidade: smallint().notNull().default(1),
  ...carimbos,
});

export const bandas = pgTable('bandas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  ...carimbos,
});

export const membros = pgTable('membros', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  ministerioId: uuid().references(() => ministerios.id, { onDelete: 'set null' }),
  papel: papelMembro().notNull().default('musico'),
  instrumentos: instrumento().array().notNull().default(sql`'{}'`),
  /** Quantas vezes por mês a pessoa topa ser escalada nesta igreja; nulo = sem limite. O rodízio respeita. */
  maxPorMes: integer(),
  /** "Quero tocar pelo menos N vezes por mês": enquanto não chega nisso no mês, o rodízio põe a pessoa na frente. Nulo = tanto faz. */
  minPorMes: integer(),
  /** "Vamos juntos": pessoas da mesma igreja (membros.id) com quem a pessoa prefere ser escalada (família, carona). O rodízio aproxima. */
  juntoCom: uuid().array().notNull().default(sql`'{}'`),
  ...carimbos,
}, (t) => [uniqueIndex('membros_igreja_usuario').on(t.igrejaId, t.usuarioId)]);

export const convites = pgTable('convites', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  codigo: text().notNull().unique(),
  papel: papelMembro().notNull().default('musico'),
  expiraEm: timestamp({ withTimezone: true }).notNull(),
  ...carimbos,
});
