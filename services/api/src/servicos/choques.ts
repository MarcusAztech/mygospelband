import { encontroQueChoca, JANELA_CHOQUE_MS, nomeDoEncontro, type Choque, type EncontroDaPessoa } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, ministerios, usuarios } from '../db/esquema/index.js';

interface Linha { membroId: string; nome: string | null; cultoId: string; data: Date; funcao: string; rotulo: string }

/** Escalas (sem recusas) de membros entre `de` e `ate`, com o nome de cada encontro. Roda dentro de comContexto. */
async function escalasNoPeriodo(tx: Transacao, de: Date, ate: Date, membroIds?: string[]): Promise<Linha[]> {
  if (membroIds && membroIds.length === 0) return [];
  const linhas = await tx.select({
    membroId: escalas.membroId, nome: usuarios.nome, cultoId: cultos.id, data: cultos.data, funcao: escalas.funcao,
    tipo: cultos.tipo, titulo: cultos.titulo, ministerio: ministerios.nome,
  }).from(escalas)
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .leftJoin(ministerios, eq(ministerios.id, cultos.ministerioId))
    .leftJoin(membros, eq(membros.id, escalas.membroId))
    .leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(ne(escalas.confirmacao, 'recusado'), gte(cultos.data, de), lte(cultos.data, ate),
      membroIds ? inArray(escalas.membroId, membroIds) : undefined))
    .orderBy(asc(cultos.data));
  return linhas.flatMap((l) => (l.membroId ? [{
    membroId: l.membroId, nome: l.nome, cultoId: l.cultoId, data: l.data, funcao: l.funcao, rotulo: nomeDoEncontro(l),
  }] : []));
}

/** membroId → encontros dele perto das datas pedidas (para achar choque de horário). */
export async function encontrosPerto(tx: Transacao, membroIds: string[], datas: Date[]): Promise<Map<string, EncontroDaPessoa[]>> {
  const mapa = new Map<string, EncontroDaPessoa[]>();
  if (membroIds.length === 0 || datas.length === 0) return mapa;
  const tempos = datas.map((d) => d.getTime());
  const de = new Date(Math.min(...tempos) - JANELA_CHOQUE_MS);
  const ate = new Date(Math.max(...tempos) + JANELA_CHOQUE_MS);
  for (const l of await escalasNoPeriodo(tx, de, ate, [...new Set(membroIds)])) {
    const lista = mapa.get(l.membroId) ?? [];
    if (!lista.some((e) => e.cultoId === l.cultoId)) lista.push({ cultoId: l.cultoId, data: l.data, rotulo: l.rotulo });
    mapa.set(l.membroId, lista);
  }
  return mapa;
}

/** Quem está escalado em dois encontros que se atropelam (menos de 3 horas), de agora até `dias` à frente. */
export async function listarChoques(tx: Transacao, agora: Date, dias: number): Promise<Choque[]> {
  const linhas = await escalasNoPeriodo(tx, agora, new Date(agora.getTime() + dias * 86_400_000));
  const vistos = new Set<string>();
  const itens: Choque[] = [];
  for (const a of linhas) {
    for (const b of linhas) {
      if (a.membroId !== b.membroId || a.cultoId >= b.cultoId) continue;
      if (Math.abs(a.data.getTime() - b.data.getTime()) >= JANELA_CHOQUE_MS) continue;
      const chave = `${a.membroId}|${a.cultoId}|${b.cultoId}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      const [x, y] = a.data <= b.data ? [a, b] : [b, a];
      const curto = (l: Linha) => ({ cultoId: l.cultoId, data: l.data.toISOString(), rotulo: l.rotulo, funcao: l.funcao });
      itens.push({ membroId: a.membroId, nome: a.nome ?? 'Alguém', encontros: [curto(x), curto(y)] });
    }
  }
  return itens.sort((p, q) => p.encontros[0].data.localeCompare(q.encontros[0].data));
}

export { encontroQueChoca };
