import type { ReactNode } from 'react';
import type { Levada, PoseNaBateria } from './baquetas';
import type { Alterna } from './alterna';
import type { Batida } from './batida-na-mao';
import type { Dedilha } from './dedilha';
import type { Instrumento3D } from './medidas';
import type { Pose } from './pose';
import type { PoseNoTeclado } from './pose-no-teclado';

/** A mão que toca as cordas: um dedo em cada uma, a palheta atravessando todas, ou dois dedos se revezando no contrabaixo. */
export type OutraMao = Dedilha | Batida | Alterna;

export interface PropsDoInstrumento {
  instrumento: Instrumento3D;
  pose: Pose;
  /** Muda a cada vez que a posição soa, para as cordas vibrarem. */
  soou?: number | string | null;
  /** Num dedilhado, a corda que soa agora: só ela vibra. */
  soando?: { corda: number } | null;
  /** Mostra também a mão que toca. */
  outraMao?: OutraMao | null;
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

export interface PropsDasBaquetas {
  pose: PoseNaBateria;
  /** Muda a cada passo: dois toques iguais seguidos são duas batidas. */
  vez: string;
  /** Para o leitor de tela, o que está sendo tocado. */
  diz: string;
  /** O que explicar embaixo quando as mãos aparecem. */
  nota: string;
  /** Exercício só na caixa: a câmera chega perto dela. */
  naCaixa?: boolean;
  /** O desenho, que continua sendo o padrão. */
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
