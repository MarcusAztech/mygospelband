import type { CompassoExercicio } from '@mgb/contratos';

/*
 * Compassos dos exercícios de tempo. O bpm conta o pulso: a semínima nos simples (4/4, 3/4…) e a semínima
 * pontuada nos compostos (6/8, 12/8). O passo é a menor divisão da grade: meio tempo ou um terço (a colcheia).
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

export function medida(compasso: CompassoExercicio = '4/4'): Medida {
  const [cima, baixo] = compasso.split('/').map(Number) as [number, number];
  const composto = baixo === 8;
  // Simples: clique em cada tempo, forte no 1. Composto: clique em cada colcheia, forte de três em três.
  const cliqueACada = composto ? 1 : 2;
  const total = cima * cliqueACada;
  const forteACada = composto ? 3 : total;
  const passosDaContagem = compasso === '2/4' ? total * 2 : total;
  const noCompasso = (passo: number) => ((passo % total) + total) % total;
  return {
    passosPorTempo: composto ? 3 : 2,
    passosPorCompasso: total,
    rotulos: Array.from({ length: total }, (_, i) => (i % cliqueACada ? 'e' : String(i / cliqueACada + 1))),
    passosDaContagem,
    cliquesDaContagem: passosDaContagem / cliqueACada,
    numero: (passo) => Math.floor(noCompasso(passo) / cliqueACada) + 1,
    clique: (passo) => (noCompasso(passo) % cliqueACada ? null : noCompasso(passo) % forteACada ? 'fraco' : 'forte'),
  };
}
