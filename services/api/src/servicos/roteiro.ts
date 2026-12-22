import { montarRoteiro, msDaParte, type ItemRepertorio, type MomentoRoteiro, type Roteiro } from '@mgb/contratos';
import { asc, eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, roteiroMomentos } from '../db/esquema/index.js';
import { itensPorCulto } from './repertorios.js';

/** Momentos do roteiro do culto, na ordem salva. Roda dentro de comContexto. */
export async function momentosDoCulto(tx: Transacao, cultoId: string): Promise<Roteiro['momentos']> {
  const linhas = await tx.select().from(roteiroMomentos).where(eq(roteiroMomentos.cultoId, cultoId)).orderBy(asc(roteiroMomentos.ordem));
  return linhas.map((l) => ({
    id: l.id, posicao: l.posicao, titulo: l.titulo, duracaoMin: l.duracaoMin, responsavel: l.responsavel, notas: l.notas, telao: l.telao,
  }));
}

/** Segundos da música: a duração cadastrada ou a conta pelo mapa, BPM e compasso. */
export function segundosDaMusica(m: ItemRepertorio): number | null {
  const v = m.versao;
  if (!v) return null;
  if (v.duracaoSegundos) return v.duracaoSegundos;
  if (!v.bpm || v.mapa.length === 0) return null;
  let ms = 0;
  for (const p of v.mapa) {
    const t = msDaParte(p, v.bpm, v.compasso);
    if (t === null) return null;
    ms += t;
  }
  return Math.round(ms / 1000);
}

/** Roteiro completo (momentos e músicas intercalados, com horários) para o assistente. */
export async function roteiroCompleto(tx: Transacao, cultoId: string) {
  const [c] = await tx.select({ id: cultos.id, data: cultos.data }).from(cultos).where(eq(cultos.id, cultoId));
  if (!c) return null;
  const momentos: MomentoRoteiro[] = await momentosDoCulto(tx, cultoId);
  const musicas = [...((await itensPorCulto(tx, [cultoId])).get(cultoId) ?? [])].sort((a, b) => a.ordem - b.ordem);
  const r = montarRoteiro(momentos, musicas.map((m) => ({ titulo: m.titulo, tom: m.tom, duracaoSegundos: segundosDaMusica(m) })));
  return {
    inicio: c.data.toISOString(),
    totalMin: r.totalMin,
    itens: r.itens.map((i) => ({ ...i, horario: new Date(c.data.getTime() + i.inicioMin * 60_000).toISOString() })),
  };
}
