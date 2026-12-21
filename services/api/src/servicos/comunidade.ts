import type { DadosPublicados, EnviarParaComunidade, FilaRevisao, Musica, Publicacao } from '@mgb/contratos';
import { desc, eq, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { publicacoes } from '../db/esquema/index.js';

/** O que a igreja do contexto já enviou, do mais novo ao mais antigo. */
export async function listarPublicacoes(tx: Transacao): Promise<Publicacao[]> {
  return (await tx.select().from(publicacoes).orderBy(desc(publicacoes.criadoEm)).limit(200)).map(paraPublicacao);
}

function paraPublicacao(p: typeof publicacoes.$inferSelect): Publicacao {
  return {
    id: p.id, musicaId: p.musicaId, dados: p.dados, tipo: p.tipo, autorizadoPor: p.autorizadoPor, comprovacao: p.comprovacao,
    situacao: p.situacao, motivo: p.motivo, enviadaEm: p.criadoEm.toISOString(),
  };
}

/** Só o que pode ser público. As observações da igreja ficam de fora. */
export function dadosPublicos(m: Musica): DadosPublicados {
  const v = m.versoes.find((x) => x.daIgreja && x.principal);
  return {
    titulo: m.titulo, autores: m.autores, tomOriginal: m.tomOriginal, bpm: m.bpm, temas: m.temas,
    versao: v ? {
      nome: v.nome, interprete: v.interprete, tom: v.tom, bpm: v.bpm, compasso: v.compasso,
      duracaoSegundos: v.duracaoSegundos, links: v.links, mapa: v.mapa,
    } : null,
  };
}

/*
 * Daqui para baixo, tudo passa por funções do banco (migração "comunidade") que rodam com os direitos do dono:
 * são as únicas portas para escrever no catálogo público, e cada uma confere quem pediu.
 */

const primeira = async <T>(tx: Transacao, consulta: ReturnType<typeof sql>) => (await tx.execute(consulta)).rows[0] as { r: T };

export const souRevisor = async (tx: Transacao) => (await primeira<boolean>(tx, sql`select mgb_sou_revisor() as r`)).r;

/** Publica na hora. Nulo se a música já está publicada. A função confere a liderança e a dona da música. */
export async function publicarNaComunidade(tx: Transacao, m: Musica, pedido: EnviarParaComunidade): Promise<Publicacao | null> {
  const { r: id } = await primeira<string | null>(tx, sql`select mgb_publicar_musica(${m.id}::uuid, ${JSON.stringify(dadosPublicos(m))}::jsonb,
    ${pedido.tipo}::tipo_autorizacao, ${pedido.autorizadoPor}, ${pedido.comprovacao}) as r`);
  if (!id) return null;
  const [p] = await tx.select().from(publicacoes).where(eq(publicacoes.id, id));
  return paraPublicacao(p!);
}

export const retirarPublicacao = async (tx: Transacao, id: string) =>
  (await primeira<boolean>(tx, sql`select mgb_retirar_publicacao(${id}::uuid) as r`)).r;

export const denunciarMusica = async (tx: Transacao, musicaId: string, motivo: string) =>
  (await primeira<boolean>(tx, sql`select mgb_denunciar_musica(${musicaId}::uuid, ${motivo}) as r`)).r;

export const filaRevisao = async (tx: Transacao) => (await primeira<FilaRevisao>(tx, sql`select mgb_fila_revisao() as r`)).r;

export const decidirDenuncia = async (tx: Transacao, id: string, retirar: boolean) =>
  (await primeira<boolean>(tx, sql`select mgb_decidir_denuncia(${id}::uuid, ${retirar}) as r`)).r;
