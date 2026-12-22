import { type EnviarImagemTelao, type ImagemTelao, IMAGENS_TELAO_POR_IGREJA, TAMANHO_MAXIMO_IMAGEM_TELAO } from '@mgb/contratos';
import { asc, count, eq, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { telaoImagens } from '../db/esquema/index.js';
import { tipoDoArquivo } from './partituras.js';

const colunas = { id: telaoImagens.id, nome: telaoImagens.nome, tamanho: telaoImagens.tamanho, miniatura: telaoImagens.miniatura };

export const listarImagensTelao = (tx: Transacao, igrejaId: string): Promise<ImagemTelao[]> =>
  tx.select(colunas).from(telaoImagens).where(eq(telaoImagens.igrejaId, igrejaId)).orderBy(asc(telaoImagens.id));

export type RecusaImagem = 'tipo' | 'tamanho' | 'quantidade';

export async function guardarImagemTelao(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, { nome, arquivo, miniatura }: EnviarImagemTelao): Promise<ImagemTelao | RecusaImagem> {
  const conteudo = Buffer.from(arquivo, 'base64');
  const tipo = tipoDoArquivo(conteudo);
  if (tipo !== 'image/png' && tipo !== 'image/jpeg') return 'tipo';
  if (tipoDoArquivo(Buffer.from(miniatura, 'base64')) !== 'image/jpeg') return 'tipo';
  if (conteudo.length > TAMANHO_MAXIMO_IMAGEM_TELAO) return 'tamanho';
  // Uma por vez, senão duas juntas passariam do limite.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`telao:${ctx.igrejaId}`}, 0))`);
  const [uso] = await tx.select({ n: count() }).from(telaoImagens).where(eq(telaoImagens.igrejaId, ctx.igrejaId));
  if (uso!.n >= IMAGENS_TELAO_POR_IGREJA) return 'quantidade';
  const [i] = await tx.insert(telaoImagens)
    .values({ nome, igrejaId: ctx.igrejaId, tipo, tamanho: conteudo.length, conteudo, miniatura, enviadaPor: ctx.usuarioId }).returning(colunas);
  return i!;
}

export async function arquivoDaImagemTelao(tx: Transacao, igrejaId: string, id: string): Promise<{ tipo: string; conteudo: Buffer } | null> {
  const [i] = await tx.select({ tipo: telaoImagens.tipo, conteudo: telaoImagens.conteudo }).from(telaoImagens)
    .where(sql`${telaoImagens.id} = ${id} and ${telaoImagens.igrejaId} = ${igrejaId}`);
  return i ?? null;
}

export async function apagarImagemTelao(tx: Transacao, igrejaId: string, id: string): Promise<{ nome: string } | null> {
  const [i] = await tx.delete(telaoImagens).where(sql`${telaoImagens.id} = ${id} and ${telaoImagens.igrejaId} = ${igrejaId}`).returning({ nome: telaoImagens.nome });
  return i ?? null;
}
