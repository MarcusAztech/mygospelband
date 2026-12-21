import { z } from 'zod';
import { LinkMusica, ParteMapa } from './musicas.js';

/**
 * Banco "Da comunidade": a igreja compartilha uma música dizendo quem autorizou e
 * ela aparece na hora para todas. Qualquer conta avisa um problema; a igreja ou um revisor retira.
 */

export const TipoAutorizacao = z.enum(['composicao_propria', 'autor', 'editora', 'dominio_publico']);
export type TipoAutorizacao = z.infer<typeof TipoAutorizacao>;

export const SituacaoPublicacao = z.enum(['publicada', 'retirada']);
export type SituacaoPublicacao = z.infer<typeof SituacaoPublicacao>;

export const EnviarParaComunidade = z.object({
  tipo: TipoAutorizacao,
  /** Nome da pessoa ou empresa que autorizou. */
  autorizadoPor: z.string().trim().min(3).max(160),
  /** Como conferir: contato, contrato, link da autorização, ano da obra em domínio público. */
  comprovacao: z.string().trim().min(5).max(1000),
  /** Quem envia declara que tem a autorização. */
  declaro: z.literal(true),
});
export type EnviarParaComunidade = z.infer<typeof EnviarParaComunidade>;

/** Cópia dos dados no momento do envio: é exatamente isto que fica público. */
export const DadosPublicados = z.object({
  titulo: z.string(),
  autores: z.array(z.string()),
  tomOriginal: z.string().nullable(),
  bpm: z.number().int().nullable(),
  temas: z.array(z.string()),
  versao: z.object({
    nome: z.string(), interprete: z.string().nullable(), tom: z.string().nullable(), bpm: z.number().int().nullable(),
    compasso: z.string().nullable(), duracaoSegundos: z.number().int().nullable(), links: z.array(LinkMusica), mapa: z.array(ParteMapa),
  }).nullable(),
});
export type DadosPublicados = z.infer<typeof DadosPublicados>;

export const Publicacao = z.object({
  id: z.uuid(),
  musicaId: z.uuid().nullable(),
  dados: DadosPublicados,
  tipo: TipoAutorizacao,
  autorizadoPor: z.string(),
  comprovacao: z.string(),
  situacao: SituacaoPublicacao,
  /** Por que foi retirada. */
  motivo: z.string().nullable(),
  enviadaEm: z.string(),
});
export type Publicacao = z.infer<typeof Publicacao>;
export const ListaPublicacoes = z.object({ itens: z.array(Publicacao) });

export const Denunciar = z.object({ motivo: z.string().trim().min(5).max(1000) });
export type Denunciar = z.infer<typeof Denunciar>;

/** O que espera decisão do revisor. */
export const FilaRevisao = z.object({
  denuncias: z.array(z.object({
    id: z.uuid(), musicaId: z.uuid(), titulo: z.string(), motivo: z.string(), criadaEm: z.string(),
    autorizadoPor: z.string().nullable(), comprovacao: z.string().nullable(),
    igreja: z.string().nullable(), enviadaPor: z.string().nullable(),
  })),
});
export type FilaRevisao = z.infer<typeof FilaRevisao>;

export const DecidirDenuncia = z.object({ retirar: z.boolean() });
