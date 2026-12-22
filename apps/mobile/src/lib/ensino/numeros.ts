import type { Exercicio, FraseEmNumeros, NivelOuvido } from '@mgb/contratos';
import type { tocarSons } from './som';

/** Cantar pelo número: 1 é a casa do tom, e cada número é um degrau da escala. */

export const NIVEIS_NUMEROS: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: 'Fácil', explica: 'Só o 1, o 3 e o 5, as notas do acorde da casa.' },
  2: { nome: 'Normal', explica: 'Do 1 ao 5, com degraus e saltos.' },
  3: { nome: 'Difícil', explica: 'Entram o 6 e o 7, e os saltos aumentam.' },
};

export const exercicioDosNumeros = ({ id, notas }: FraseEmNumeros): Extract<Exercicio, { tipo: 'cantar' }> =>
  ({ id, tipo: 'cantar', instrucao: '', notas, toleranciaCents: 50, segundosPorNota: 1.3 });

export function situarFrase({ tomFalado, musica, numeros }: FraseEmNumeros): string {
  const onde = musica ? `No tom de "${musica}", ${tomFalado}.` : `Em ${tomFalado}.`;
  return `${onde} O 1 é ${tomFalado.split(' ')[0]}.${numeros.includes(7) ? ' O 7 fica logo abaixo do 1.' : ''}`;
}

const DURA = 0.7;
/** Para conferir depois de cantar. */
export const sonsDaFrase = ({ notas }: FraseEmNumeros, aguda: boolean): Parameters<typeof tocarSons>[0] =>
  notas.map((n, i) => ({ nota: n + (aguda ? 12 : 0), em: i * DURA, dura: DURA }));
