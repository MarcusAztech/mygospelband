import type { Culto } from '@mgb/contratos';

export interface ProximoEncontro { culto: Culto; musicas: { titulo: string; tom: string | null; tambem: string[] }[] }

const DIAS = 14;

/**
 * Próximos encontros com as músicas de cada um, para planejar as semanas de uma vez.
 * `tambem` traz as datas de outros cultos a até duas semanas com a mesma música. Ensaio repete de propósito e não conta.
 */
export function proximosEncontros(cultos: Culto[], agora: Date): ProximoEncontro[] {
  const futuros = cultos.filter((c) => new Date(c.data) >= agora).sort((a, b) => a.data.localeCompare(b.data));
  return futuros.map((culto) => ({
    culto,
    musicas: [...culto.repertorio].sort((a, b) => a.ordem - b.ordem).map((m) => ({
      titulo: m.titulo,
      tom: m.tom ?? m.versao?.tom ?? null,
      tambem: culto.tipo === 'ensaio' ? [] : futuros
        .filter((o) => o.id !== culto.id && o.tipo !== 'ensaio' && Math.abs(Date.parse(o.data) - Date.parse(culto.data)) <= DIAS * 86_400_000
          && o.repertorio.some((x) => x.musicaId === m.musicaId))
        .map((o) => o.data),
    })),
  }));
}
