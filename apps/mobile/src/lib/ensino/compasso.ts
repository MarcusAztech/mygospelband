/*
 * Compassos dos exercícios de tempo. O bpm conta o pulso: a semínima no 4/4 e a semínima pontuada no 6/8.
 * O passo é a menor divisão da grade: meio tempo no 4/4 e um terço (a colcheia) no 6/8.
 */

export type Compasso = '4/4' | '6/8';

export interface Medida {
  passosPorTempo: number;
  passosPorCompasso: number;
  /** O que escrever embaixo de cada passo da grade. */
  rotulos: string[];
  /** Quantos cliques tem a contagem, que dura um compasso. */
  cliquesDaContagem: number;
  /** Número que se conta em voz alta neste passo. Aceita passo negativo (contagem). */
  numero: (passo: number) => number;
  clique: (passo: number) => 'forte' | 'fraco' | null;
}

const MEDIDAS: Record<Compasso, { passosPorTempo: number; rotulos: string[]; cliqueACada: number; forteACada: number }> = {
  '4/4': { passosPorTempo: 2, rotulos: ['1', 'e', '2', 'e', '3', 'e', '4', 'e'], cliqueACada: 2, forteACada: 8 },
  '6/8': { passosPorTempo: 3, rotulos: ['1', '2', '3', '4', '5', '6'], cliqueACada: 1, forteACada: 3 },
};

export function medida(compasso: Compasso = '4/4'): Medida {
  const { passosPorTempo, rotulos, cliqueACada, forteACada } = MEDIDAS[compasso];
  const total = rotulos.length;
  const noCompasso = (passo: number) => ((passo % total) + total) % total;
  return {
    passosPorTempo, passosPorCompasso: total, rotulos,
    cliquesDaContagem: total / cliqueACada,
    numero: (passo) => Math.floor(noCompasso(passo) / cliqueACada) + 1,
    clique: (passo) => (noCompasso(passo) % cliqueACada ? null : noCompasso(passo) % forteACada ? 'fraco' : 'forte'),
  };
}
