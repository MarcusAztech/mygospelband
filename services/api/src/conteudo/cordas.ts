import type { Exercicio } from '@mgb/contratos';

/** Atalhos para escrever aulas de violão, guitarra e baixo. */

export const AFINACAO_VIOLAO = [40, 45, 50, 55, 59, 64]; // Mi Lá Ré Sol Si Mi
export const AFINACAO_BAIXO = [28, 33, 38, 43]; // Mi Lá Ré Sol

/** Formas de acorde, da corda mais grossa para a mais fina; null é corda que não se toca. */
const FORMAS = {
  C: [null, 3, 2, 0, 1, 0],
  G: [3, 2, 0, 0, 0, 3],
  D: [null, null, 0, 2, 3, 2],
  A: [null, 0, 2, 2, 2, 0],
  E: [0, 2, 2, 1, 0, 0],
  Em: [0, 2, 2, 0, 0, 0],
  Am: [null, 0, 2, 2, 1, 0],
  Dm: [null, null, 0, 2, 3, 1],
  // Fá sem pestana inteira: as quatro cordas finas.
  F: [null, null, 3, 2, 1, 1],
  Bm: [null, 2, 4, 4, 3, 2],
  E5: [0, 2, 2, null, null, null],
  A5: [null, 0, 2, 2, null, null],
  F5: [1, 3, 3, null, null, null],
  G5: [3, 5, 5, null, null, null],
  C5: [null, 3, 5, 5, null, null],
  D5: [null, 5, 7, 7, null, null],
} satisfies Record<string, (number | null)[]>;

export const formas = (...nomes: (keyof typeof FORMAS)[]) => nomes.map((nome) => ({ nome, casas: FORMAS[nome] }));

/** Forma de um acorde maior ou menor qualquer: a das aulas, se houver; senão, a pestana na casa mais baixa. */
export function formaDe(nome: string, raiz: number, menor: boolean): (number | null)[] {
  if (nome in FORMAS) return FORMAS[nome as keyof typeof FORMAS];
  const naSexta = (raiz - 4 + 12) % 12;
  const naQuinta = (raiz - 9 + 12) % 12;
  const c = Math.min(naSexta, naQuinta);
  return naSexta < naQuinta
    ? [c, c + 2, c + 2, menor ? c : c + 1, c, c]
    : [null, c, c + 2, c + 2, menor ? c + 1 : c + 2, c];
}

/** Notas no braço escritas como pares [corda, casa]; corda 1 é a mais fina. */
export const noBraco = (...pares: [corda: number, casa: number][]) => pares.map(([corda, casa]) => ({ corda, casa }));

type Batida = Extract<Exercicio, { tipo: 'batida' }>;

/**
 * Repete um compasso de batida: "B" para baixo, "C" para cima, "." não toca. Cada letra é meio tempo,
 * ou um terço no 6/8 (`porTempo` = 3). Ex.: "B.BC.CBC" ocupa 4 tempos e "B.BCBC", com 3 por tempo, um compasso de 6/8.
 */
export function golpesDeMao(compasso: string, vezes: number, porTempo = 2): Pick<Batida, 'tempos' | 'golpes'> {
  const tempos = compasso.length / porTempo;
  const golpes = Array.from({ length: vezes }, (_, v) => [...compasso].flatMap((letra, i) => (
    letra === '.' ? [] : [{ tempo: v * tempos + i / porTempo, sentido: letra === 'B' ? 'baixo' as const : 'cima' as const }]))).flat();
  return { tempos: tempos * vezes, golpes };
}

/** O acorde de cada momento da batida: `noTempo([0, acorde], [4, outro])`. */
export const noTempo = (...trocas: [tempo: number, acorde: { nome: string; casas: (number | null)[] }][]) => trocas.map(([tempo, acorde]) => ({ tempo, ...acorde }));
