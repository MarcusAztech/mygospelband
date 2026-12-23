import type { Exercicio } from '@mgb/contratos';
import { medidaDoExercicio } from './compasso';

export type ExercicioDeGolpes = Extract<Exercicio, { tipo: 'batida' | 'levada' }>;

export const temposDoCompasso = (ex: Parameters<typeof medidaDoExercicio>[0]) => { const m = medidaDoExercicio(ex); return m.passosPorCompasso / m.passosPorTempo; };
export const quantosCompassos = (ex: ExercicioDeGolpes) => Math.ceil(ex.tempos / temposDoCompasso(ex));

/** Os golpes de um compasso só, com o tempo contado do começo dele. */
export function golpesDoCompasso<E extends ExercicioDeGolpes>(ex: E, compasso: number): E['golpes'] {
  const tempos = temposDoCompasso(ex);
  return (ex.golpes as { tempo: number }[]).map((g) => ({ ...g, tempo: g.tempo - compasso * tempos }))
    // Terços de tempo não são exatos em ponto flutuante.
    .filter((g) => g.tempo > -0.01 && g.tempo < tempos - 0.01) as E['golpes'];
}

/** Igual para dois compassos que se tocam do mesmo jeito. */
export const escritaDoCompasso = (ex: ExercicioDeGolpes, compasso: number) => {
  const { passosPorTempo } = medidaDoExercicio(ex);
  return JSON.stringify(golpesDoCompasso(ex, compasso).map((g) => ({ ...g, tempo: Math.round(g.tempo * passosPorTempo) })));
};

/**
 * O que mostrar embaixo do compasso que soa, para a virada não pegar ninguém de surpresa. Nulo quando todos são iguais.
 * Nos outros casos vem sempre, até no último: a tela não pode mudar de altura com a pessoa batendo nela.
 */
export function compassoSeguinte(ex: ExercicioDeGolpes, compasso: number): { compasso: number | null; muda: boolean } | null {
  const escritas = Array.from({ length: quantosCompassos(ex) }, (_, i) => escritaDoCompasso(ex, i));
  if (new Set(escritas).size < 2) return null;
  const depois = escritas[compasso + 1];
  return { compasso: depois === undefined ? null : compasso + 1, muda: depois !== undefined && depois !== escritas[compasso] };
}
