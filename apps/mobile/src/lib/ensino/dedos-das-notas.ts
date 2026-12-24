import { tr } from '@/lib/idioma';
import { dedosDaEscala } from './dedos';
import { type DedosNasTeclas, NUMERO_NA_TECLA } from './dedos-do-acorde';
import { ehPreta } from './teclas';

/* Que dedo toca cada nota, uma de cada vez, no teclado. */

const DO_CENTRAL = 60;
const NOTAS_DA_MAO = 5;
/** De um Dó ao outro, só nas brancas. */
const NOTAS_DA_ESCALA = 8;

export interface NotasNaMao { mao: 'direita' | 'esquerda'; dedos: DedosNasTeclas }

/** Só quando há um jeito único: cinco brancas seguidas, com a mão parada, ou a escala de Dó inteira. */
export function dedosDasNotas(notas: number[]): NotasNaMao | null {
  const usadas = [...new Set(notas)].sort((a, b) => a - b);
  const [grave, aguda] = [usadas[0]!, usadas.at(-1)!];
  const brancasNoTrecho = Array.from({ length: aguda - grave + 1 }, (_, i) => grave + i).filter((n) => !ehPreta(n));
  if (usadas.join() !== brancasNoTrecho.join()) return null;
  if (grave < DO_CENTRAL && aguda >= DO_CENTRAL) return null;
  const mao = grave >= DO_CENTRAL ? 'direita' : 'esquerda';
  const naMao = usadas.map((_, i) => (mao === 'direita' ? i + 1 : NOTAS_DA_MAO - i));
  const dedos = usadas.length === NOTAS_DA_MAO ? naMao
    : usadas.length === NOTAS_DA_ESCALA && grave % 12 === 0 ? dedosDaEscala(0, false)[mao] : null;
  return dedos && { mao, dedos: Object.fromEntries(usadas.map((n, i) => [n, dedos[i]!])) };
}

export const fraseDaMao = ({ mao }: NotasNaMao) => tr('Com a mão {0}. {1}', mao, NUMERO_NA_TECLA);
