import { planoDeEnsaio, type MusicaParaEnsaiar, type PlanoEnsaio } from '@mgb/contratos';
import { and, asc, eq, gt, isNull, lt, ne, type SQL } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos } from '../db/esquema/index.js';
import { itensPorCulto } from './repertorios.js';

const DIA = 86_400_000;

/**
 * Plano de ensaio de um encontro. Se ele tem repertório, ensaia esse; se é um ensaio sem repertório,
 * ensaia o do próximo culto ou evento do mesmo ministério (até 14 dias depois).
 * O histórico conta os cultos e eventos do mesmo ministério no último ano. Nulo = encontro não existe.
 */
export async function planoDoEncontro(tx: Transacao, cultoId: string, minutos: number, agora = new Date()): Promise<PlanoEnsaio | null> {
  const [c] = await tx.select({ id: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo, ministerioId: cultos.ministerioId })
    .from(cultos).where(eq(cultos.id, cultoId));
  if (!c) return null;
  const doMinisterio: SQL = c.ministerioId ? eq(cultos.ministerioId, c.ministerioId) : isNull(cultos.ministerioId);
  let alvo = c;
  let itens = (await itensPorCulto(tx, [c.id])).get(c.id) ?? [];
  if (!itens.length && c.tipo === 'ensaio') {
    const proximos = await tx.select({ id: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo, ministerioId: cultos.ministerioId }).from(cultos)
      .where(and(doMinisterio, ne(cultos.tipo, 'ensaio'), gt(cultos.data, c.data), lt(cultos.data, new Date(c.data.getTime() + 14 * DIA))))
      .orderBy(asc(cultos.data)).limit(5);
    const porCulto = await itensPorCulto(tx, proximos.map((p) => p.id));
    const achado = proximos.find((p) => porCulto.get(p.id)?.length);
    if (achado) { alvo = achado; itens = porCulto.get(achado.id)!; }
  }
  if (!itens.length) return { alvo: null, minutos, itens: [], passagemFinalMin: 0 };
  const anteriores = await tx.select({ id: cultos.id, data: cultos.data }).from(cultos)
    .where(and(doMinisterio, ne(cultos.tipo, 'ensaio'), lt(cultos.data, alvo.data), gt(cultos.data, new Date(alvo.data.getTime() - 365 * DIA))));
  const dataDe = new Map(anteriores.map((a) => [a.id, a.data]));
  const historico = new Map<string, { vezes: number; ultimaVez: Date | null }>();
  for (const [id, lista] of await itensPorCulto(tx, anteriores.map((a) => a.id))) {
    for (const musicaId of new Set(lista.map((i) => i.musicaId))) {
      const h = historico.get(musicaId) ?? { vezes: 0, ultimaVez: null };
      const d = dataDe.get(id)!;
      historico.set(musicaId, { vezes: h.vezes + 1, ultimaVez: !h.ultimaVez || d > h.ultimaVez ? d : h.ultimaVez });
    }
  }
  const musicas: MusicaParaEnsaiar[] = [...itens].sort((a, b) => a.ordem - b.ordem).map((i) => ({
    musicaId: i.musicaId, titulo: i.titulo, tom: i.tom ?? i.versao?.tom ?? null, ...(historico.get(i.musicaId) ?? { vezes: 0, ultimaVez: null }),
  }));
  return {
    alvo: { cultoId: alvo.id, data: alvo.data.toISOString(), tipo: alvo.tipo, titulo: alvo.titulo ?? null },
    minutos,
    ...planoDeEnsaio(musicas, minutos, agora),
  };
}
