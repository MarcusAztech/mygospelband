import { acharNaLetra, letraNoArranjo, type AchadaNaLetra, type DecidirRetirada, type Letra, type LetraAnterior, type PaginaLetras, type LetraEncontrada, type PedidoRetirada, type PedirRetirada, type SalvarLetra, temAcordes, type VersoesComLetra } from '@mgb/contratos';
import { and, asc, desc, eq, gt, isNull, sql, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import type { Transacao } from '../db/cliente.js';
import { versaoRetirada } from './partituras.js';
import { cultos, musicas, musicaVersoes, repertorioItens, repertorios, usuarios, versaoLetras, versaoLetrasAnteriores, versaoPartituras } from '../db/esquema/index.js';

const colunas = {
  versaoId: versaoLetras.versaoId, musicaId: musicaVersoes.musicaId, conteudo: versaoLetras.conteudo, tom: versaoLetras.tom,
  origem: versaoLetras.origem, detalheOrigem: versaoLetras.detalheOrigem, retiradaEm: versaoLetras.retiradaEm, retiradaMotivo: versaoLetras.retiradaMotivo,
};
interface Linha extends Omit<Letra, 'retirada'> { retiradaEm: Date | null; retiradaMotivo: string | null }

const paraLetra = ({ retiradaEm, retiradaMotivo, ...l }: Linha): Letra =>
  ({ ...l, retirada: retiradaEm && { em: retiradaEm.toISOString(), motivo: retiradaMotivo ?? '' } });

const desta = (musicaId: string, versaoId: string): SQL => and(eq(musicaVersoes.id, versaoId), eq(musicaVersoes.musicaId, musicaId))!;

export async function buscarLetra(tx: Transacao, musicaId: string, versaoId: string): Promise<Letra | null> {
  const [l] = await tx.select(colunas).from(versaoLetras).innerJoin(musicaVersoes, eq(musicaVersoes.id, versaoLetras.versaoId)).where(desta(musicaId, versaoId));
  return l ? paraLetra(l) : null;
}

/** Como a letra estava antes, da mudança mais nova para a mais antiga. */
export async function letrasAnteriores(tx: Transacao, musicaId: string, versaoId: string): Promise<LetraAnterior[]> {
  const a = versaoLetrasAnteriores;
  const linhas = await tx.select({ id: a.id, conteudo: a.conteudo, tom: a.tom, salvaEm: a.salvaEm, por: usuarios.nome }).from(a)
    .innerJoin(musicaVersoes, eq(musicaVersoes.id, a.versaoId)).leftJoin(usuarios, eq(usuarios.id, a.enviadaPor))
    .where(desta(musicaId, versaoId)).orderBy(desc(a.criadoEm), desc(a.id));
  return linhas.map((l) => ({ ...l, salvaEm: l.salvaEm.toISOString() }));
}

/** Letras das versões escolhidas para o culto, na ordem do repertório e já no arranjo do encontro, se houver. Nulo se o culto não é desta igreja. */
export async function letrasDoCulto(tx: Transacao, cultoId: string): Promise<Letra[] | null> {
  const [culto] = await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, cultoId));
  if (!culto) return null;
  const linhas = await tx.select({ letra: colunas, arranjo: repertorioItens.arranjo, tomDoCulto: repertorioItens.tom, mapa: musicaVersoes.mapa }).from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(versaoLetras, eq(versaoLetras.versaoId, repertorioItens.versaoId))
    .innerJoin(musicaVersoes, eq(musicaVersoes.id, versaoLetras.versaoId))
    .where(eq(repertorios.cultoId, cultoId)).orderBy(asc(repertorioItens.ordem));
  // A mesma versão pode aparecer duas vezes no culto; a letra vai uma vez só.
  const porVersao = Map.groupBy(linhas, (l) => l.letra.versaoId);
  return [...porVersao.values()].map((iguais) => {
    const { letra, arranjo, tomDoCulto, mapa } = iguais[0]!;
    const pronta = paraLetra(letra);
    // Com dois arranjos da mesma versão não dá para seguir os dois: fica como foi escrita.
    const umSo = iguais.every((l) => JSON.stringify(l.arranjo) === JSON.stringify(arranjo));
    if (!pronta.conteudo || !arranjo?.length || !umSo) return pronta;
    // Em dois tons no mesmo culto, a letra fica no tom em que foi escrita e cada tela leva para o seu.
    const culto = iguais.every((l) => l.tomDoCulto === tomDoCulto) ? tomDoCulto : null;
    const { conteudo, fora, tom } = letraNoArranjo(pronta.conteudo, mapa, arranjo, { letra: pronta.tom, culto });
    return { ...pronta, conteudo, tom, ...(fora.length ? { foraDoArranjo: fora } : {}) };
  });
}

/** Quais versões da igreja já têm letra, cifra ou partitura. A retirada também conta: não há o que escrever nela. */
export async function versoesComLetra(tx: Transacao, igrejaId: string): Promise<VersoesComLetra> {
  const letras = await tx.select({ id: versaoLetras.versaoId, conteudo: versaoLetras.conteudo, retiradaEm: versaoLetras.retiradaEm }).from(versaoLetras).where(eq(versaoLetras.igrejaId, igrejaId));
  const comPartitura = new Set((await tx.selectDistinct({ id: versaoPartituras.versaoId }).from(versaoPartituras).where(eq(versaoPartituras.igrejaId, igrejaId))).map((p) => p.id));
  return {
    versoes: [...new Set([...letras.map((l) => l.id), ...comPartitura])],
    semAcordes: letras.filter((l) => l.conteudo && !l.retiradaEm && !comPartitura.has(l.id) && !temAcordes(l.conteudo)).map((l) => l.id),
  };
}

/** Todas as letras da igreja, sem as que foram retiradas. */
export async function letrasDaIgreja(tx: Transacao, igrejaId: string, depois: string | undefined, limite: number): Promise<PaginaLetras> {
  const linhas = await tx.select(colunas).from(versaoLetras).innerJoin(musicaVersoes, eq(musicaVersoes.id, versaoLetras.versaoId))
    .where(and(eq(versaoLetras.igrejaId, igrejaId), isNull(versaoLetras.retiradaEm), depois ? gt(versaoLetras.versaoId, depois) : undefined))
    .orderBy(asc(versaoLetras.versaoId)).limit(limite + 1);
  const itens = linhas.slice(0, limite).map(paraLetra);
  return { itens, depois: linhas.length > limite ? itens.at(-1)!.versaoId : null };
}

/** Músicas com aquele trecho na letra, em qualquer versão da igreja. Uma linha por música, em ordem de título. */
export async function acharPelaLetra(tx: Transacao, igrejaId: string, trecho: string, limite = 20): Promise<AchadaNaLetra[]> {
  const linhas = await tx.select({ musicaId: musicaVersoes.musicaId, versaoId: versaoLetras.versaoId, conteudo: versaoLetras.conteudo })
    .from(versaoLetras).innerJoin(musicaVersoes, eq(musicaVersoes.id, versaoLetras.versaoId)).innerJoin(musicas, eq(musicas.id, musicaVersoes.musicaId))
    .where(and(eq(versaoLetras.igrejaId, igrejaId), isNull(versaoLetras.retiradaEm)))
    .orderBy(asc(musicas.titulo), asc(versaoLetras.versaoId));
  const achadas = new Map<string, AchadaNaLetra>();
  for (const { conteudo, ...l } of linhas) {
    if (achadas.has(l.musicaId)) continue;
    const verso = acharNaLetra(conteudo ?? '', trecho);
    if (verso) achadas.set(l.musicaId, { ...l, trecho: verso });
    if (achadas.size === limite) break;
  }
  return [...achadas.values()];
}

/** Cria ou troca a letra. 'versao' = não é uma versão desta igreja; 'retirada' = saiu a pedido de quem tem o direito. */
export async function salvarLetra(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, musicaId: string, versaoId: string,
  { declaro: _d, ...dados }: z.output<typeof SalvarLetra>): Promise<Letra | 'versao' | 'retirada'> {
  const [v] = await tx.select({ id: musicaVersoes.id }).from(musicaVersoes)
    .where(and(desta(musicaId, versaoId), eq(musicaVersoes.igrejaId, ctx.igrejaId))).for('update');
  if (!v) return 'versao';
  if (await versaoRetirada(tx, versaoId)) return 'retirada';
  const valores = { ...dados, enviadaPor: ctx.usuarioId };
  await tx.insert(versaoLetras).values({ ...valores, versaoId, igrejaId: ctx.igrejaId })
    .onConflictDoUpdate({ target: versaoLetras.versaoId, set: valores });
  return (await buscarLetra(tx, musicaId, versaoId))!;
}

/** O RLS não deixa apagar a que foi retirada. */
export async function apagarLetra(tx: Transacao, musicaId: string, versaoId: string): Promise<boolean> {
  if (!(await buscarLetra(tx, musicaId, versaoId))) return false;
  return (await tx.delete(versaoLetras).where(eq(versaoLetras.versaoId, versaoId)).returning({ id: versaoLetras.versaoId })).length > 0;
}

// Daqui para baixo, funções do banco com os direitos do dono (migração "letras"); cada uma confere quem pediu.

const primeira = async <T>(tx: Transacao, consulta: SQL) => ((await tx.execute(consulta)).rows[0] as { r: T }).r;

/** Guarda o pedido e devolve os e-mails de quem revisa. */
export const pedirRetirada = (tx: Transacao, { declaro: _d, ...p }: PedirRetirada) =>
  primeira<string[]>(tx, sql`select mgb_pedir_retirada(${JSON.stringify(p)}::jsonb) as r`);
export const listarPedidosRetirada = (tx: Transacao) => primeira<PedidoRetirada[]>(tx, sql`select mgb_pedidos_retirada() as r`);
export const procurarLetras = (tx: Transacao, titulo: string) => primeira<LetraEncontrada[]>(tx, sql`select mgb_procurar_letras(${titulo}) as r`);
export const decidirRetirada = (tx: Transacao, id: string, d: DecidirRetirada) =>
  primeira<boolean>(tx, sql`select mgb_decidir_retirada(${id}::uuid, ${`{${d.versoes.join(',')}}`}::uuid[], ${d.motivo}) as r`);
