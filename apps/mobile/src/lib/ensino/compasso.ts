import type { CompassoExercicio } from '@mgb/contratos';

/*
 * Compassos dos exercícios de tempo. O bpm conta o pulso: a semínima nos simples (4/4, 3/4…) e a semínima
 * pontuada nos compostos (6/8, 12/8). O passo é a menor divisão da grade: meio tempo ou um terço (a colcheia),
 * ou um quarto de tempo (a semicolcheia) quando o exercício pede.
 */

export interface Medida {
  passosPorTempo: number;
  passosPorCompasso: number;
  /** O que escrever embaixo de cada passo da grade. */
  rotulos: string[];
  /** Um compasso de contagem; dois no 2/4, que sozinho seria curto demais. */
  passosDaContagem: number;
  cliquesDaContagem: number;
  /** Número que se conta em voz alta neste passo. Aceita passo negativo (contagem). */
  numero: (passo: number) => number;
  clique: (passo: number) => 'forte' | 'fraco' | null;
}

/** Cada parte do tempo como se conta em voz alta: "um e dois e" ou "um i e a". */
const PARTES = { 2: ['', 'e'], 4: ['', 'i', 'e', 'a'] };

/** `fina`: semicolcheias. Não muda os compostos, que já se dividem em três. */
export function medida(compasso: CompassoExercicio = '4/4', fina = false): Medida {
  const [cima, baixo] = compasso.split('/').map(Number) as [number, number];
  const composto = baixo === 8;
  // Simples: clique em cada tempo, forte no 1. Composto: clique em cada colcheia, forte de três em três.
  const divisao = fina ? 4 : 2;
  const cliqueACada = composto ? 1 : divisao;
  const total = cima * cliqueACada;
  const forteACada = composto ? 3 : total;
  const passosDaContagem = compasso === '2/4' ? total * 2 : total;
  const noCompasso = (passo: number) => ((passo % total) + total) % total;
  return {
    passosPorTempo: composto ? 3 : divisao,
    passosPorCompasso: total,
    rotulos: Array.from({ length: total }, (_, i) => (i % cliqueACada ? PARTES[divisao][i % cliqueACada]! : String(i / cliqueACada + 1))),
    passosDaContagem,
    cliquesDaContagem: passosDaContagem / cliqueACada,
    numero: (passo) => Math.floor(noCompasso(passo) / cliqueACada) + 1,
    clique: (passo) => (noCompasso(passo) % cliqueACada ? null : noCompasso(passo) % forteACada ? 'fraco' : 'forte'),
  };
}

/** A medida com a grade que o exercício precisa: fina só se algum golpe cai no meio de uma colcheia. */
export function medidaDoExercicio({ compasso, golpes = [], acordes = [] }: {
  compasso?: CompassoExercicio; golpes?: { tempo: number }[]; acordes?: { tempo: number }[];
}): Medida {
  return medida(compasso, [...golpes, ...acordes].some((g) => !Number.isInteger(g.tempo * 2)));
}

/** Na música inteira, há mais para tocar que o tempo 1 de cada compasso? */
export function temDesenho({ compasso, golpes }: { compasso: CompassoExercicio; golpes: { tempo: number }[] }): boolean {
  const m = medida(compasso);
  return golpes.some((g) => Math.round(g.tempo * m.passosPorTempo) % m.passosPorCompasso !== 0);
}
