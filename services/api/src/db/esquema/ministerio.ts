import type { ParteMapa } from '@mgb/contratos';
import { boolean, index, integer, jsonb, pgEnum, pgTable, smallint, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, membros, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';
import { musicas, musicaVersoes } from './catalogo.js';

/** O que é o encontro: culto, ensaio ou outro evento (casamento, congresso, vigília...). */
export const tipoEvento = pgEnum('tipo_evento', ['culto', 'ensaio', 'evento']);

export const cultos = pgTable('cultos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  data: timestamp({ withTimezone: true }).notNull(),
  local: text(),
  tipo: tipoEvento().notNull().default('culto'),
  /** Nome opcional ("Culto da família", "Ensaio geral"). Sem ele, o app mostra o tipo. */
  titulo: text(),
  ministerioId: uuid().references(() => ministerios.id, { onDelete: 'set null' }),
  /** Quantos minutos antes a equipe chega (passagem de som). Nulo = não marcado. */
  chegadaMin: smallint(),
  /** Recado da liderança para quem vai: roupa, onde estacionar, o que levar. */
  observacao: text(),
  ...carimbos,
});

export const confirmacaoEscala = pgEnum('confirmacao_escala', ['pendente', 'confirmado', 'recusado']);

export const escalas = pgTable('escalas', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  cultoId: uuid().notNull().references(() => cultos.id, { onDelete: 'cascade' }),
  /** Membro da igreja; vazio quando é alguém de fora (convidado). */
  membroId: uuid().references(() => membros.id, { onDelete: 'cascade' }),
  convidadoNome: text(),
  /** WhatsApp ou e-mail do convidado de fora, para o líder chamar. */
  convidadoContato: text(),
  funcao: text().notNull(),
  tom: text(),
  confirmacao: confirmacaoEscala().notNull().default('pendente'),
  /** O músico não pode e ofereceu a vaga: outro membro pode assumir. Nulo = sem troca pedida. */
  trocaPedidaEm: timestamp({ withTimezone: true }),
  trocaRecado: text(),
  /** Chamada feita pela liderança depois do culto/ensaio: veio (true), faltou (false), não marcada (nulo). */
  presente: boolean(),
  /** A própria pessoa marcou "Cheguei" no dia do encontro (janela em JANELA_CHEGUEI). A liderança vê na chamada. */
  chegouEm: timestamp({ withTimezone: true }),
  /** Ainda não publicada: só a liderança vê (RLS) e ninguém recebe aviso. */
  rascunho: boolean().notNull().default(false),
  /** Aprendiz (estágio): toca junto para aprender, não ocupa vaga do ministério. */
  aprendiz: boolean().notNull().default(false),
  /** Quando o app pediu o "como foi" desta pessoa depois do encontro (um aviso só por encontro). */
  retornoPedidoEm: timestamp({ withTimezone: true }),
  ...carimbos,
});

export const indisponibilidades = pgTable('indisponibilidades', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  membroId: uuid().notNull().references(() => membros.id, { onDelete: 'cascade' }),
  inicio: timestamp({ withTimezone: true }).notNull(),
  fim: timestamp({ withTimezone: true }).notNull(),
  /** Regra de recorrência no formato RRULE (RFC 5545), quando se repete. */
  recorrencia: text(),
  ...carimbos,
});

export const repertorios = pgTable('repertorios', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  cultoId: uuid().references(() => cultos.id, { onDelete: 'set null' }),
  nome: text().notNull(),
  ...carimbos,
});

export const repertorioItens = pgTable('repertorio_itens', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  repertorioId: uuid().notNull().references(() => repertorios.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'restrict' }),
  versaoId: uuid().references(() => musicaVersoes.id, { onDelete: 'set null' }),
  ordem: integer().notNull(),
  tom: text(),
  /** Quem canta. O tom de cada cantor sai daqui, sem outra tabela. */
  cantaId: uuid().references(() => membros.id, { onDelete: 'set null' }),
  /** Combinado só para este repertório. */
  recado: text(),
  /** Ordem das partes só para este repertório. Nulo = o mapa da versão. */
  arranjo: jsonb().$type<ParteMapa[]>(),
  ...carimbos,
});

export const tipoAviso = pgEnum('tipo_aviso', ['escalado', 'lembrete', 'recusou', 'sem_resposta']);
export const estadoAviso = pgEnum('estado_aviso', ['enviando', 'enviado', 'falhou']);

/**
 * Avisos por e-mail de cada escala: um "escalado" quando a pessoa entra na escala e um "lembrete"
 * na véspera. Uma linha por escala e tipo, para nunca mandar duas vezes. Fechada ao app (RLS sem
 * política): só as funções mgb_avisos_* mexem aqui.
 */
export const avisos = pgTable('avisos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  escalaId: uuid().notNull().references(() => escalas.id, { onDelete: 'cascade' }),
  tipo: tipoAviso().notNull(),
  estado: estadoAviso().notNull().default('enviando'),
  tentativas: smallint().notNull().default(1),
  erro: text(),
  ...carimbos,
}, (t) => [unique('avisos_escala_tipo').on(t.escalaId, t.tipo)]);

/** Resumo da semana por e-mail para a liderança: uma linha por pessoa, igreja e semana (segunda, AAAA-MM-DD). Fechada ao app. */
export const resumosSemanais = pgTable('resumos_semanais', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  semana: text().notNull(),
  ...carimbos,
}, (t) => [unique('resumos_semanais_unico').on(t.igrejaId, t.usuarioId, t.semana)]);

/**
 * Encontros apagados nos últimos 30 dias, com o que precisa para voltar: o encontro, a escala, as tarefas e o roteiro.
 * O repertório não entra: ele continua existindo (fica sem encontro) e é religado ao restaurar.
 */
export const lixeiraCultos = pgTable('lixeira_cultos', {
  /** O mesmo id do encontro apagado: restaurar devolve tudo com os mesmos ids. */
  id: uuid().primaryKey(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  apagadoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  apagadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
  dados: jsonb().$type<Record<string, unknown>>().notNull(),
}, (t) => [index('lixeira_cultos_igreja_id_idx').on(t.igrejaId)]);

/**
 * Ministérios apagados nos últimos 30 dias: o ministério, quem participa, lugares fixos, bandas, conversa e pedidos,
 * e os ids de encontros/equipes/membros que ficaram sem ministério (para religar ao restaurar).
 */
export const lixeiraMinisterios = pgTable('lixeira_ministerios', {
  /** O mesmo id do ministério apagado. */
  id: uuid().primaryKey(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  apagadoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  apagadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
  dados: jsonb().$type<Record<string, unknown>>().notNull(),
}, (t) => [index('lixeira_ministerios_igreja_id_idx').on(t.igrejaId)]);
