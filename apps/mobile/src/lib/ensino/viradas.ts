import { tr } from '@/lib/idioma';
import type { Batida, CompassoBatida, PecaBateria } from '@mgb/contratos';
import { type SomDaBatida, sonsDoCompassoDaBatida, TEMPOS_DO_COMPASSO } from './batidas';

/** Viradas para escolher pelo tamanho. Só com caixa e bumbo, que toda bateria tem. Sem React, para poder testar. */

export type TamanhoDaVirada = 'curta' | 'media' | 'inteira';
export interface Virada {
  id: string; nome: string; quando: string; compasso: CompassoBatida; tamanho: TamanhoDaVirada;
  bpmDe: number; bpmAte: number;
  /** Em que tempo do compasso ela começa, contado a partir de zero: dali em diante a levada para. */
  de: number;
  golpes: { tempo: number; peca: PecaBateria }[];
}

const LETRAS: Record<string, PecaBateria> = { B: 'bumbo', C: 'caixa', H: 'chimbal', P: 'prato' };
/** Um item por passo, com as peças que soam juntas; "." não toca. */
export const lerDesenho = (desenho: string, porTempo: number, de = 0) =>
  desenho.split(' ').flatMap((passo, i) => (passo === '.' ? [] : [...passo].map((l) => ({ tempo: de + i / porTempo, peca: LETRAS[l]! }))));

const POR_TEMPO: Record<CompassoBatida, number> = { '4/4': 2, '3/4': 2, '6/8': 3 };
const LEVADA: Record<CompassoBatida, string> = { '4/4': 'HB H HC H HB H HC H', '3/4': 'HB . HC . HC .', '6/8': 'HB H H HC H H' };
const COMPASSOS = 4;

const virada = (compasso: CompassoBatida, tamanho: TamanhoDaVirada, id: string, nome: string, quando: string, [bpmDe, bpmAte]: [number, number], de: number, desenho: string, porTempo = POR_TEMPO[compasso]): Virada =>
  ({ id, nome, quando, compasso, tamanho, bpmDe, bpmAte, de, golpes: lerDesenho(desenho, porTempo, de) });

/** Semicolcheia só até 80 por minuto, como nas aulas. Virada nova entra no fim do seu tamanho, da mais simples para a mais cheia. */
export const VIRADAS: Virada[] = [
  virada('4/4', 'curta', 'parar-no-4', tr('Parar no 4'), tr('Silêncio também é virada. Combine com a banda para todo mundo parar junto.'), [50, 150], 3, '. .'),
  virada('4/4', 'curta', 'duas-no-4', tr('Duas na caixa'), tr('Só avisa que a parte vai mudar, sem chamar atenção. Serve quase sempre.'), [50, 150], 3, 'C C'),
  virada('4/4', 'curta', 'quatro-no-4', tr('Quatro rápidas'), tr('Quatro toques dentro do 4, para música lenta que vai crescer.'), [50, 80], 3, 'C C C C', 4),
  virada('4/4', 'media', 'quatro-na-caixa', tr('Quatro na caixa'), tr('Dois toques no 3 e dois no 4. A primeira que vale a pena decorar.'), [50, 130], 2, 'C C C C'),
  virada('4/4', 'media', 'com-bumbo', tr('Com o bumbo no 4'), tr('O bumbo entra no lugar da terceira caixa. Soa maior sem ficar mais difícil.'), [50, 120], 2, 'C C B C'),
  virada('4/4', 'media', 'galope', tr('Galope'), tr('Um toque longo e dois curtos em cada tempo. Empurra para o refrão.'), [50, 80], 2, 'C . C C C . C C', 4),
  virada('4/4', 'media', 'oito-na-caixa', tr('Oito na caixa'), tr('Quatro toques por tempo, do 3 ao 4. Comece baixo e cresça.'), [50, 80], 2, 'C C C C C C C C', 4),
  virada('4/4', 'inteira', 'quatro-fortes', tr('Quatro fortes'), tr('Caixa e bumbo juntos em cada tempo. Boa antes do último refrão.'), [50, 150], 0, 'CB . CB . CB . CB .'),
  virada('4/4', 'inteira', 'crescendo', tr('Crescendo'), tr('Oito toques iguais, do mais baixo ao mais forte. O volume sobe, o andamento não.'), [50, 130], 0, 'C C C C C C C C'),
  virada('4/4', 'inteira', 'tres-em-tres', tr('De três em três'), tr('Um bumbo e duas caixas, repetindo. Conte sem parar, porque os grupos passam por cima do tempo.'), [50, 110], 0, 'B C C B C C B C'),

  virada('3/4', 'curta', 'tres-parar', tr('Parar no 3'), tr('A banda respira junto antes de voltar no 1.'), [60, 150], 2, '. .'),
  virada('3/4', 'curta', 'tres-duas', tr('Duas na caixa'), tr('Dois toques no 3. Leve, para acompanhar a congregação.'), [60, 140], 2, 'C C'),
  virada('3/4', 'media', 'tres-quatro', tr('Quatro na caixa'), tr('Dois toques no 2 e dois no 3.'), [60, 130], 1, 'C C C C'),
  virada('3/4', 'media', 'tres-com-bumbo', tr('Com o bumbo no 3'), tr('Igual à anterior, com o bumbo no lugar da terceira caixa.'), [60, 120], 1, 'C C B C'),
  virada('3/4', 'inteira', 'tres-crescendo', tr('Crescendo'), tr('Seis toques iguais, do mais baixo ao mais forte.'), [60, 130], 0, 'C C C C C C'),
  virada('3/4', 'inteira', 'tres-em-grupos', tr('Dois grupos de três'), tr('Um bumbo e duas caixas, duas vezes. Por um compasso, a música parece andar em dois.'), [60, 110], 0, 'B C C B C C'),

  virada('6/8', 'curta', 'seis-parar', tr('Parar no 4'), tr('Tudo para na metade do compasso e volta no 1. Conte até seis por dentro.'), [40, 80], 1, '. . .'),
  virada('6/8', 'curta', 'seis-duas', tr('Duas no fim'), tr('Um toque no 5 e outro no 6, depois da caixa do 4.'), [40, 75], 4 / 3, 'C C'),
  virada('6/8', 'media', 'seis-tres', tr('Três na caixa'), tr('Um toque no 4, um no 5 e um no 6. São três, não quatro.'), [40, 75], 1, 'C C C'),
  virada('6/8', 'media', 'seis-com-bumbo', tr('Com o bumbo no 6'), tr('Caixa no 4 e no 5, bumbo no 6. O pé puxa para o 1.'), [40, 75], 1, 'C C B'),
  virada('6/8', 'inteira', 'seis-crescendo', tr('Seis com bumbo por baixo'), tr('Seis toques de caixa, com o bumbo no 1 e no 4. Comece baixo e cresça.'), [40, 75], 0, 'CB C C CB C C'),
  virada('6/8', 'inteira', 'seis-em-grupos', tr('Bumbo e duas caixas'), tr('O pé marca o 1 e o 4, e as mãos respondem.'), [40, 75], 0, 'B C C B C C'),
];

const FOLGA = 0.01;

/** Três compassos de levada, o primeiro com o prato da volta, e a virada no quarto: o desenho que a biblioteca de batidas também usa. */
export function batidaDaVirada({ id, nome, quando, compasso, bpmDe, bpmAte, de, golpes }: Virada): Batida {
  const tempos = TEMPOS_DO_COMPASSO[compasso];
  const levada = lerDesenho(LEVADA[compasso], POR_TEMPO[compasso]);
  const volta = levada.map((g) => (g.tempo === 0 && g.peca === 'chimbal' ? { ...g, peca: 'prato' as const } : g));
  const fim = [...levada.filter((g) => g.tempo < de - FOLGA), ...golpes];
  return {
    id: `virada-${id}`, nome, quando, instrumentos: ['bateria'], compasso, bpmDe, bpmAte, tempos: tempos * COMPASSOS,
    golpes: [volta, levada, levada, fim].flatMap((c, n) => c.map((g) => ({ ...g, tempo: n * tempos + g.tempo }))),
  };
}

/** Uma virada só faz sentido com o que vem antes e com a chegada: um compasso de levada, o dela e o prato no 1. */
export function sonsParaOuvir(v: Virada, bpm: number): SomDaBatida[] {
  const b = batidaDaVirada(v);
  const compasso = (TEMPOS_DO_COMPASSO[v.compasso] * 60) / bpm;
  const depois = (n: number, quanto: number) => sonsDoCompassoDaBatida(b, 'bateria', bpm, n, 'exemplo').map((s) => ({ ...s, em: s.em + quanto }));
  return [...depois(1, 0), ...depois(COMPASSOS - 1, compasso), ...depois(0, compasso * 2).filter((s) => s.em < compasso * 2 + FOLGA)];
}

export const TAMANHOS: Record<TamanhoDaVirada, string> = { curta: tr('Curta'), media: tr('Média'), inteira: tr('O compasso todo') };
export const tamanhosDe = (compasso: CompassoBatida) => (Object.keys(TAMANHOS) as TamanhoDaVirada[]).filter((t) => viradasDe(compasso, t).length > 0);
export const viradasDe = (compasso: CompassoBatida, tamanho: TamanhoDaVirada) => VIRADAS.filter((v) => v.compasso === compasso && v.tamanho === tamanho);
