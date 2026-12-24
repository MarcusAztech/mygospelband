import { tr } from '@/lib/idioma';
import type { SomDaBatida } from './batidas';
import { notaDaCorda } from './avaliacao';
import type { Mao } from './rudimentos';

/** Exercícios de dedo para cordas e teclado: que dedo toca cada nota, sem som nem tela. */

/** O que se toca junto. São sempre dois passos por tempo. */
export interface Passo<N> { notas: N[] }
export interface NotaNaCorda { corda: number; casa: number; dedo: number; nota: number }
export interface NotaNaTecla { mao: Mao; dedo: number; nota: number }

interface Exercicio { id: string; nome: string; explica: string }
/** `corda`: o desenho inteiro em cada corda. `vizinha`: o segundo dedo de cada par toca na corda mais fina ao lado. */
export interface DeCorda extends Exercicio { dedos: number[]; jeito: 'corda' | 'vizinha'; volta: boolean }
export interface DeTecla extends Exercicio { dedos: number[] }

export const DE_CORDA: DeCorda[] = [
  { id: 'um-por-casa', nome: tr('Um dedo por casa'), explica: tr('Indicador, médio, anelar e mindinho, um em cada casa, em todas as cordas. Deixe os dedos perto do braço.'), dedos: [1, 2, 3, 4], jeito: 'corda', volta: true },
  { id: 'pulando', nome: tr('Pulando um dedo'), explica: tr('Os mesmos quatro dedos em outra ordem: 1, 3, 2, 4. Obriga cada um a se mexer sozinho.'), dedos: [1, 3, 2, 4], jeito: 'corda', volta: true },
  { id: 'fracos', nome: tr('Anelar e mindinho'), explica: tr('Os dois dedos que mais custam a obedecer. Comece bem devagar.'), dedos: [3, 4, 3, 4, 2, 4, 2, 4], jeito: 'corda', volta: false },
  { id: 'aranha', nome: tr('Aranha'), explica: tr('Os dedos 1 e 3 ficam em uma corda, o 2 e o 4 na corda ao lado. Bom para trocar de corda sem olhar.'), dedos: [1, 2, 3, 4], jeito: 'vizinha', volta: true },
];

export const DE_TECLA: DeTecla[] = [
  { id: 'cinco', nome: tr('Os cinco dedos'), explica: tr('Do polegar ao mindinho e de volta, um dedo em cada tecla. As cinco notas precisam soar iguais.'), dedos: [1, 2, 3, 4, 5, 4, 3, 2] },
  { id: 'saltando', nome: tr('Saltando uma tecla'), explica: tr('Um dedo sim, outro não. A mão fica parada: só os dedos se mexem.'), dedos: [1, 3, 2, 4, 3, 5, 4, 2] },
  { id: 'fracos', nome: tr('Anelar e mindinho'), explica: tr('Os dedos 4 e 5 são os que mais custam a obedecer. Comece bem devagar.'), dedos: [3, 4, 3, 4, 5, 4, 5, 4] },
  { id: 'abrindo', nome: tr('Abrindo e fechando'), explica: tr('Começa pelos dedos das pontas e vai fechando até o do meio. Prepara a mão para os acordes.'), dedos: [1, 5, 2, 4, 3, 4, 2, 5] },
];

/** Da corda mais grossa à mais fina, com o dedo 1 na `casa`; com `volta`, retorna pelo mesmo caminho. */
export function notasNasCordas({ dedos, jeito, volta }: DeCorda, afinacao: number[], casa: number): Passo<NotaNaCorda>[] {
  const aoLado = jeito === 'vizinha' ? 1 : 0;
  const ida: Passo<NotaNaCorda>[] = [];
  for (let c = afinacao.length; c > aoLado; c--) {
    dedos.forEach((dedo, i) => {
      const corda = c - (i % 2) * aoLado;
      ida.push({ notas: [{ corda, casa: casa + dedo - 1, dedo, nota: notaDaCorda(afinacao, corda, casa + dedo - 1) }] });
    });
  }
  return volta ? [...ida, ...ida.slice().reverse()] : ida;
}

/** As cinco teclas de Dó a Sol, onde cada mão descansa. */
const TECLAS = { D: [60, 62, 64, 65, 67], E: [55, 53, 52, 50, 48] };
export const dedoNaTecla = (mao: Mao, dedo: number) => TECLAS[mao][dedo - 1]!;

export type Maos = Mao | 'DE';
/** Com as duas mãos, o mesmo dedo toca nas duas: elas andam em sentidos opostos. */
export const notasNasTeclas = ({ dedos }: DeTecla, maos: Maos): Passo<NotaNaTecla>[] =>
  dedos.map((dedo) => ({ notas: ([...maos] as Mao[]).map((mao) => ({ mao, dedo, nota: dedoNaTecla(mao, dedo) })) }));

export const PASSOS_POR_TEMPO = 2;

/** Uma volta. O pulso fica sempre; `exemplo` soma as notas. */
export function sonsDosDedos(passos: Passo<{ nota: number }>[], bpm: number, exemplo: boolean): SomDaBatida[] {
  const dura = 60 / bpm / PASSOS_POR_TEMPO;
  return [
    ...passos.flatMap((_, i) => (i % PASSOS_POR_TEMPO ? [] : [{ peca: 'chimbal' as const, em: i * dura, volume: 0.8 }])),
    ...(exemplo ? passos.flatMap((p, i) => p.notas.map(({ nota }) => ({ nota, em: i * dura, dura, volume: 0.25 }))) : []),
  ];
}
