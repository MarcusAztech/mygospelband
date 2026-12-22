import type { DadosPublicados, ExtremosMelodia, LinkMusica, OrigemLetra, ParteMapa, PedirRetirada, SituacaoMusica, TipoPartitura } from '@mgb/contratos';
import { boolean, check, customType, index, integer, jsonb, pgEnum, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { carimbos, id, instrumento } from './comum.js';
import { usuarios } from './identidade.js';
import { igrejas } from './igreja.js';

export const camadaMusica = pgEnum('camada_musica', ['nosso', 'comunidade', 'igreja']);

/**
 * Catálogo em três camadas. "Nosso" e "Da comunidade" não têm igreja_id (visíveis a todos);
 * "Da igreja" tem igreja_id e só aparece para aquela igreja.
 */
export const musicas = pgTable('musicas', {
  id: id(),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  camada: camadaMusica().notNull(),
  titulo: text().notNull(),
  autores: text().array().notNull().default(sql`'{}'::text[]`),
  tomOriginal: text(),
  bpm: integer(),
  /** Momento do culto ou assunto (lista fechada em contratos: TEMAS). */
  temas: text().array().notNull().default(sql`'{}'::text[]`),
  /** De onde veio a música e quem liberou (exigência de direitos, p10). */
  origemDeclarada: text().notNull(),
  licenca: text(),
  impressaoDigital: text(),
  /** Saiu do catálogo público: some das listas, mas repertórios antigos continuam com o título. */
  retiradaEm: timestamp({ withTimezone: true }),
  ...carimbos,
});

/**
 * Versões de uma música que a igreja toca (gravação de referência, tom, andamento, links e mapa).
 * A música pode ser do catálogo público. Sem igreja_id = versão de referência de uma música pública,
 * que só a publicação na comunidade cria.
 */
export const musicaVersoes = pgTable('musica_versoes', {
  id: id(),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  interprete: text(),
  tom: text(),
  bpm: integer(),
  compasso: text(),
  duracaoSegundos: integer(),
  links: jsonb().$type<LinkMusica[]>().notNull().default([]),
  mapa: jsonb().$type<ParteMapa[]>().notNull().default([]),
  observacoes: text(),
  /** Nota mais grave e mais aguda da melodia, para sugerir o tom de cada cantor. */
  melodia: jsonb().$type<ExtremosMelodia>(),
  principal: boolean().notNull().default(false),
  ...carimbos,
}, (t) => [uniqueIndex('musica_versoes_principal').on(t.igrejaId, t.musicaId).where(sql`${t.principal}`)]);

/** Versão da igreja: guarda só as diferenças e herda as correções da original. */
export const musicasIgreja = pgTable('musicas_igreja', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  musicaOrigemId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  diferencas: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  /** Aprendendo ou guardada (contratos: SituacaoMusica). Nula = no repertório da igreja. */
  situacao: text().$type<SituacaoMusica>(),
  ...carimbos,
}, (t) => [
  uniqueIndex('musicas_igreja_uma_por_musica').on(t.igrejaId, t.musicaOrigemId),
  check('musicas_igreja_situacao', sql`${t.situacao} in ('aprendendo', 'guardada')`),
]);

export const arranjos = pgTable('arranjos', {
  id: id(),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  instrumento: instrumento().notNull(),
  nivel: smallint().notNull().default(1),
  musicxml: text(),
  /** Acordes em graus (I, IV, V…) para transpor para o tom da igreja. */
  acordesGraus: jsonb().$type<unknown[]>(),
  versao: integer().notNull().default(1),
  ...carimbos,
});

export const tipoAutorizacao = pgEnum('tipo_autorizacao', ['composicao_propria', 'autor', 'editora', 'dominio_publico']);
export const situacaoPublicacao = pgEnum('situacao_publicacao', ['publicada', 'retirada']);

/**
 * Música da igreja levada ao banco "Da comunidade", com quem autorizou.
 * Fica guardado mesmo se a música ou a igreja for apagada: é a prova da autorização.
 */
export const publicacoes = pgTable('publicacoes', {
  id: id(),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'set null' }),
  usuarioId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  musicaId: uuid().references(() => musicas.id, { onDelete: 'set null' }),
  /** A cópia pública, criada junto com o envio. */
  musicaPublicaId: uuid().references(() => musicas.id, { onDelete: 'set null' }),
  dados: jsonb().$type<DadosPublicados>().notNull(),
  tipo: tipoAutorizacao().notNull(),
  autorizadoPor: text().notNull(),
  comprovacao: text().notNull(),
  situacao: situacaoPublicacao().notNull().default('publicada'),
  motivo: text(),
  /** Quem retirou, quando foi pela revisão. */
  revisadaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  revisadaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [
  // Uma música fica publicada no máximo uma vez.
  uniqueIndex('publicacoes_ativa').on(t.musicaId).where(sql`${t.situacao} = 'publicada'`),
]);

/** Aviso de problema numa música pública (direito autoral, dado errado). */
export const denuncias = pgTable('denuncias', {
  id: id(),
  musicaId: uuid().notNull().references(() => musicas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  motivo: text().notNull(),
  resolvidaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [uniqueIndex('denuncias_aberta').on(t.musicaId, t.usuarioId).where(sql`${t.resolvidaEm} is null`)]);

/** Quem resolve os avisos de problema do banco "Da comunidade". Só o dono do banco inclui pessoas aqui. */
export const revisores = pgTable('revisores', {
  usuarioId: uuid().primaryKey().references(() => usuarios.id, { onDelete: 'cascade' }),
  ...carimbos,
});

/**
 * Letra com cifra de uma versão da igreja. Só ela lê. Quando sai a pedido de quem tem o direito, o texto é apagado
 * e a linha fica, para a igreja saber o motivo e não salvar de novo sem querer.
 */
export const versaoLetras = pgTable('versao_letras', {
  versaoId: uuid().primaryKey().references(() => musicaVersoes.id, { onDelete: 'cascade' }),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  conteudo: text(),
  tom: text(),
  origem: text().$type<OrigemLetra>().notNull(),
  detalheOrigem: text().notNull(),
  enviadaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  retiradaEm: timestamp({ withTimezone: true }),
  retiradaMotivo: text(),
  ...carimbos,
});

/**
 * Como a letra estava antes de cada mudança, para a banda voltar atrás. Quem escreve é o gatilho do banco,
 * que guarda as 10 últimas e apaga todas quando a letra sai a pedido de quem tem o direito.
 */
export const versaoLetrasAnteriores = pgTable('versao_letras_anteriores', {
  id: id(),
  versaoId: uuid().notNull().references(() => versaoLetras.versaoId, { onDelete: 'cascade' }),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  conteudo: text().notNull(),
  tom: text(),
  enviadaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  /** Quando este texto foi salvo. O `criado_em` é quando ele saiu. */
  salvaEm: timestamp({ withTimezone: true }).notNull(),
  ...carimbos,
}, (t) => [index('versao_letras_anteriores_versao_id_idx').on(t.versaoId), index('versao_letras_anteriores_igreja_id_idx').on(t.igrejaId)]);

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

/** Partituras em PDF ou foto, com a mesma regra da letra. O arquivo fica no banco: entra no RLS e no backup. */
export const versaoPartituras = pgTable('versao_partituras', {
  id: id(),
  versaoId: uuid().notNull().references(() => musicaVersoes.id, { onDelete: 'cascade' }),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  tipo: text().$type<TipoPartitura>().notNull(),
  tamanho: integer().notNull(),
  /** Nulo quando foi retirada. */
  conteudo: bytea(),
  origem: text().$type<OrigemLetra>().notNull(),
  detalheOrigem: text().notNull(),
  enviadaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  retiradaEm: timestamp({ withTimezone: true }),
  retiradaMotivo: text(),
  ...carimbos,
}, (t) => [index('versao_partituras_versao_id_idx').on(t.versaoId), index('versao_partituras_igreja_id_idx').on(t.igrejaId)]);

/** Imagem que a igreja usa atrás da letra no telão. */
export const telaoImagens = pgTable('telao_imagens', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  tipo: text().$type<'image/png' | 'image/jpeg'>().notNull(),
  tamanho: integer().notNull(),
  conteudo: bytea().notNull(),
  /** JPG pequeno em base64. */
  miniatura: text().notNull(),
  enviadaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  ...carimbos,
}, (t) => [index('telao_imagens_igreja_id_idx').on(t.igrejaId)]);

/** Pedido de retirada feito por quem tem o direito, sem conta. Só as funções da revisão leem. */
export const pedidosRetirada = pgTable('pedidos_retirada', {
  id: id(),
  nome: text().notNull(),
  email: text().notNull(),
  vinculo: text().$type<PedirRetirada['vinculo']>().notNull(),
  obra: text().notNull(),
  autores: text().notNull(),
  descricao: text().notNull(),
  decididoEm: timestamp({ withTimezone: true }),
  decididoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  decisao: text(),
  ...carimbos,
});
