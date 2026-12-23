import type { Analise, Pedido } from './analisar.js';
import type { Instrumento } from './partes.js';

/** O que a tela e o trabalhador (que faz a conta longe da tela, para ela não travar) dizem um ao outro. */
export type ParaOTrabalhador =
  /** `canais` em 44.100 Hz: um ou dois. */
  | { tipo: 'ouvir'; canais: Float32Array[]; separar: boolean; pedido: Pedido }
  /** Refaz andamento, compassos e partes do que já foi ouvido. */
  | { tipo: 'montar'; pedido: Pedido }
  /** O mesmo com uma escuta guardada de outro dia. `faixas` são os WAV que saíram da separação. */
  | { tipo: 'reabrir'; canais: Float32Array[]; faixas: Record<Instrumento, ArrayBuffer> | null; antes: Analise; pedido: Pedido };

export type Etapa = 'baixar' | 'separar' | 'ouvir';
export type DoTrabalhador =
  | { tipo: 'andou'; etapa: Etapa; feito: number }
  /** `faixas` são arquivos WAV, só quando pediu para separar. */
  | { tipo: 'pronto'; analise: Analise; faixas: Record<Instrumento, ArrayBuffer> | null }
  | { tipo: 'erro'; mensagem: string };

/** Taxa em que a tela entrega o som. */
export const HERTZ_DA_GRAVACAO = 44_100;
/** Endereço do trabalhador e dos modelos, no mesmo servidor do app. */
export const PASTA_DA_ESCUTA = '/escuta/';
