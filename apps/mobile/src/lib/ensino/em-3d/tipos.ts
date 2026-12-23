import type { ReactNode } from 'react';
import type { Levada } from './baquetas';
import type { Instrumento3D } from './medidas';
import type { Pose } from './pose';
import type { PoseNoTeclado } from './pose-no-teclado';

export interface PropsDoInstrumento {
  instrumento: Instrumento3D;
  pose: Pose;
  /** Muda a cada vez que a posição soa, para as cordas vibrarem. */
  soou?: number | string | null;
  /** Num dedilhado, a corda que soa agora: só ela vibra. */
  soando?: { corda: number } | null;
  aoTocar: (nota: number, onde: { corda: number; casa: number }) => void;
  afinacao: number[];
  /** O desenho do braço, que continua sendo o padrão. */
  children: ReactNode;
}

export interface PropsDoTeclado {
  /** Todas as notas que a tela pode mostrar, para o teclado não mudar de tamanho no meio. */
  notas: number[];
  pose: PoseNoTeclado;
  nome: (nota: number) => string;
  aoTocar: (nota: number) => void;
  /** O desenho das teclas, que continua sendo o padrão. */
  children: ReactNode;
}

export interface PropsDaBateria {
  ex: Levada;
  compasso: number;
  /** Nulo com a levada parada. */
  passo: number | null;
  /** O desenho das peças, que continua sendo o padrão. */
  children: ReactNode;
}
