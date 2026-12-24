import { tr } from '@/lib/idioma';
import type { Exercicio, FraseEmNumeros, NivelOuvido } from '@mgb/contratos';
import { nomeNota } from './avaliacao';
import type { tocarSons } from './som';

/** Cantar pelo número: 1 é a casa do tom, e cada número é um degrau da escala. */

export const NIVEIS_NUMEROS: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Só o 1, o 3 e o 5, as notas do acorde da casa.') },
  2: { nome: tr('Normal'), explica: tr('Do 1 ao 5, com degraus e saltos.') },
  3: { nome: tr('Difícil'), explica: tr('Entram o 6 e o 7, e os saltos aumentam.') },
};

export const exercicioDosNumeros = ({ id, notas }: FraseEmNumeros): Extract<Exercicio, { tipo: 'cantar' }> =>
  ({ id, tipo: 'cantar', instrucao: '', notas, toleranciaCents: 50, segundosPorNota: 1.3 });

export function situarFrase({ tomFalado, musica, numeros }: FraseEmNumeros): string {
  const onde = musica ? tr('No tom de "{0}", {1}.', musica, tomFalado) : tr('Em {0}.', tomFalado);
  return tr('{0} O 1 é {1}.{2}', onde, tomFalado.split(' ')[0], numeros.includes(7) ? tr(' O 7 fica logo abaixo do 1.') : '');
}

const DURA = 0.7;
/** Para conferir depois de cantar. */
export const sonsDaFrase = ({ notas }: FraseEmNumeros, aguda: boolean): Parameters<typeof tocarSons>[0] =>
  notas.map((n, i) => ({ nota: n + (aguda ? 12 : 0), em: i * DURA, dura: DURA }));

const LETRAS = [tr('Dó'), tr('Ré'), 'Mi', tr('Fá'), tr('Sol'), tr('Lá'), 'Si'];
const NATURAIS = [0, 2, 4, 5, 7, 9, 11];

/** Cada número é uma letra do tom, na ordem: o 3 de Mi maior é Sol#, e não Lá♭. */
export function nomeNaFrase({ tom, numeros, notas }: Pick<FraseEmNumeros, 'tom' | 'numeros' | 'notas'>): (nota: number) => string {
  const casa = 'CDEFGAB'.indexOf(tom[0]!);
  const nomes = new Map(numeros.map((numero, i) => {
    const letra = (casa + numero - 1) % 7, classe = notas[i]! % 12;
    // De -6 a 5: quanto a nota se afasta da tecla branca de mesma letra.
    const desvio = ((classe - NATURAIS[letra]! + 18) % 12) - 6;
    return [classe, `${LETRAS[letra]}${(desvio < 0 ? '♭' : '#').repeat(Math.abs(desvio))}`] as const;
  }));
  return (nota) => nomes.get(nota % 12) ?? nomeNota(nota);
}
