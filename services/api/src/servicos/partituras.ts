import { type AnexarPartitura, ESPACO_PARTITURAS_IGREJA, type Partitura, PARTITURAS_POR_VERSAO, TAMANHO_MAXIMO_PARTITURA, type TipoPartitura } from '@mgb/contratos';
import { and, asc, eq, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, musicaVersoes, repertorioItens, repertorios, versaoLetras, versaoPartituras } from '../db/esquema/index.js';

// O arquivo fica de fora: as listas não podem carregar megabytes à toa.
const colunas = {
  id: versaoPartituras.id, versaoId: versaoPartituras.versaoId, nome: versaoPartituras.nome, tipo: versaoPartituras.tipo, tamanho: versaoPartituras.tamanho,
  origem: versaoPartituras.origem, detalheOrigem: versaoPartituras.detalheOrigem, retiradaEm: versaoPartituras.retiradaEm, retiradaMotivo: versaoPartituras.retiradaMotivo,
};
interface Linha extends Omit<Partitura, 'retirada'> { retiradaEm: Date | null; retiradaMotivo: string | null }
const paraPartitura = ({ retiradaEm, retiradaMotivo, ...p }: Linha): Partitura =>
  ({ ...p, retirada: retiradaEm && { em: retiradaEm.toISOString(), motivo: retiradaMotivo ?? '' } });

const desta = (musicaId: string, versaoId: string): SQL => and(eq(musicaVersoes.id, versaoId), eq(musicaVersoes.musicaId, musicaId))!;

/** Tipo pelo começo do arquivo. O que o navegador diz que é não conta. */
export function tipoDoArquivo(b: Buffer): TipoPartitura | null {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  return null;
}

/** Letra ou partitura desta versão já saiu a pedido de quem tem o direito: nada da obra volta por aqui. */
export async function versaoRetirada(tx: Transacao, versaoId: string): Promise<boolean> {
  const [l] = await tx.select({ id: versaoLetras.versaoId }).from(versaoLetras).where(and(eq(versaoLetras.versaoId, versaoId), isNotNull(versaoLetras.retiradaEm)));
  if (l) return true;
  const [p] = await tx.select({ id: versaoPartituras.id }).from(versaoPartituras)
    .where(and(eq(versaoPartituras.versaoId, versaoId), isNotNull(versaoPartituras.retiradaEm))).limit(1);
  return !!p;
}

export async function listarPartituras(tx: Transacao, musicaId: string, versaoId: string): Promise<Partitura[]> {
  const linhas = await tx.select(colunas).from(versaoPartituras).innerJoin(musicaVersoes, eq(musicaVersoes.id, versaoPartituras.versaoId))
    .where(desta(musicaId, versaoId)).orderBy(asc(versaoPartituras.id));
  return linhas.map(paraPartitura);
}

/** Partituras das versões escolhidas para o culto. Nulo se o culto não é desta igreja. */
export async function partiturasDoCulto(tx: Transacao, cultoId: string): Promise<Partitura[] | null> {
  const [culto] = await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, cultoId));
  if (!culto) return null;
  const linhas = await tx.select(colunas).from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(versaoPartituras, eq(versaoPartituras.versaoId, repertorioItens.versaoId))
    .where(eq(repertorios.cultoId, cultoId)).orderBy(asc(repertorioItens.ordem), asc(versaoPartituras.id));
  return [...new Map(linhas.map((p) => [p.id, paraPartitura(p)])).values()];
}

export type RecusaPartitura = 'versao' | 'retirada' | 'tipo' | 'tamanho' | 'quantidade' | 'espaco';

export async function anexarPartitura(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, musicaId: string, versaoId: string,
  { declaro: _d, arquivo, ...dados }: AnexarPartitura): Promise<Partitura | RecusaPartitura> {
  const conteudo = Buffer.from(arquivo, 'base64');
  const tipo = tipoDoArquivo(conteudo);
  if (!tipo) return 'tipo';
  if (conteudo.length > TAMANHO_MAXIMO_PARTITURA) return 'tamanho';
  const [v] = await tx.select({ id: musicaVersoes.id }).from(musicaVersoes)
    .where(and(desta(musicaId, versaoId), eq(musicaVersoes.igrejaId, ctx.igrejaId))).for('update');
  if (!v) return 'versao';
  if (await versaoRetirada(tx, versaoId)) return 'retirada';
  // Uma igreja anexa um arquivo por vez, senão dois juntos passariam do espaço.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`partituras:${ctx.igrejaId}`}, 0))`);
  const [uso] = await tx.select({
    espaco: sql<number>`coalesce(sum(${versaoPartituras.tamanho}), 0)::float8`,
    nesta: sql<number>`(count(*) filter (where ${versaoPartituras.versaoId} = ${versaoId}))::int`,
  }).from(versaoPartituras).where(and(eq(versaoPartituras.igrejaId, ctx.igrejaId), isNull(versaoPartituras.retiradaEm)));
  if (uso!.nesta >= PARTITURAS_POR_VERSAO) return 'quantidade';
  if (uso!.espaco + conteudo.length > ESPACO_PARTITURAS_IGREJA) return 'espaco';
  const [p] = await tx.insert(versaoPartituras)
    .values({ ...dados, versaoId, igrejaId: ctx.igrejaId, tipo, tamanho: conteudo.length, conteudo, enviadaPor: ctx.usuarioId }).returning(colunas);
  return paraPartitura(p!);
}

export async function arquivoDaPartitura(tx: Transacao, id: string): Promise<{ tipo: TipoPartitura; conteudo: Buffer } | null> {
  const [p] = await tx.select({ tipo: versaoPartituras.tipo, conteudo: versaoPartituras.conteudo }).from(versaoPartituras).where(eq(versaoPartituras.id, id));
  return p?.conteudo ? { tipo: p.tipo, conteudo: p.conteudo } : null;
}

/** O RLS não deixa apagar a que foi retirada nem a de outra igreja. */
export async function apagarPartitura(tx: Transacao, id: string): Promise<{ nome: string } | null> {
  const [p] = await tx.delete(versaoPartituras).where(eq(versaoPartituras.id, id)).returning({ nome: versaoPartituras.nome });
  return p ?? null;
}
