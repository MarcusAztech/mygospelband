/* Onde cada dedo encosta, para desenhar a mão sobre as teclas. As medidas são em teclas brancas, contadas da esquerda. */

export type Lado = 'direita' | 'esquerda';
export const DEDOS = [1, 2, 3, 4, 5] as const;

export interface MaoNoPiano {
  lado: Lado;
  /** A tecla branca sob o dedo mais à esquerda: o polegar na direita, o mindinho na esquerda. */
  base: number;
  /** O dedo que toca agora. */
  ativo?: number;
  /** O polegar entrando por baixo, a caminho da próxima tecla. */
  polegarEm?: number;
}

/** A tecla branca (0 é a primeira) em que o dedo descansa. */
export function teclaDoDedo({ lado, base, polegarEm }: MaoNoPiano, dedo: number): number {
  if (dedo === 1 && polegarEm !== undefined) return polegarEm;
  return base + (lado === 'direita' ? dedo - 1 : 5 - dedo);
}

/* A escala de uma oitava, nota por nota: que dedo toca e onde a mão está. */
const PASSOS: Record<Lado, { dedo: number; base: number; polegarEm?: number }[]> = {
  direita: [
    { dedo: 1, base: 0 }, { dedo: 2, base: 0, polegarEm: 1.3 }, { dedo: 3, base: 0, polegarEm: 2.4 },
    { dedo: 1, base: 3 }, { dedo: 2, base: 3 }, { dedo: 3, base: 3 }, { dedo: 4, base: 3 }, { dedo: 5, base: 3 },
  ],
  esquerda: [
    { dedo: 5, base: 0 }, { dedo: 4, base: 0 }, { dedo: 3, base: 0 }, { dedo: 2, base: 0 }, { dedo: 1, base: 0 },
    { dedo: 3, base: 3 }, { dedo: 2, base: 3 }, { dedo: 1, base: 3 },
  ],
};

export const PASSOS_DA_ESCALA = 8;

export function passoDaEscala(lado: Lado, nota: number): MaoNoPiano {
  const { dedo, ...onde } = PASSOS[lado][nota]!;
  return { lado, ativo: dedo, ...onde };
}

/** A escala maior que começa na `tonica`: tom, tom, semitom, tom, tom, tom, semitom. */
export const SALTOS_DA_MAIOR = [2, 2, 1, 2, 2, 2, 1] as const;
export const escalaMaior = (tonica: number): number[] => SALTOS_DA_MAIOR.reduce<number[]>((notas, s) => [...notas, notas.at(-1)! + s], [tonica]);
