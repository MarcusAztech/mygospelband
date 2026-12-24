import { tr } from '@/lib/idioma';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import type { Quadro } from './aula-no-instrumento';
import { dedosDaMao } from './dedo-da-nota';
import { posicoesDaMao, umaTeclaPorVez, umLugarPorVez } from './frase-no-instrumento';
import { maisPertoDaPonta } from './leitura-no-instrumento';
import { comORitmo } from './melodia-cantada';
import type { OndeVer } from './onde-ver';

/** Um solo achado numa gravação, em pedaços que dá para estudar no instrumento da pessoa. Só as notas: o som é do app. */

/** `nota` na altura que soou (MIDI). `em` e `dura` em segundos, a partir do começo da gravação. */
export interface NotaDoSolo { nota: number; em: number; dura: number; /** De 0 a 1, o quanto a escuta garante a nota. */ certeza?: number }
export interface FraseDoSolo { quadro: Quadro; /** Como soam na gravação, na ordem. */ notas: NotaDoSolo[]; /** Em que ponto da gravação ela está, em segundos. */ de: number; ate: number; /** Notas que a escuta não garantiu, na altura da gravação. */ duvidas: number[] }
export interface SoloNoInstrumento { frases: FraseDoSolo[]; /** Quantas oitavas o solo inteiro andou para caber. */ oitavas: number }

/** Silêncio que separa uma frase da outra. */
const PAUSA = 0.5;
/** Mais do que isto não se guarda de uma vez. */
export const CABEM_NA_FRASE = 12;
/** Um pedaço menor do que isto não é frase. */
const MENOR_PEDACO = 3;
const DUVIDA = 0.5;
/** Até que casa procurar. No contrabaixo, primeiro as de baixo. Da 17 para cima o corpo atrapalha. */
const ATE_A_CASA = { violao: [17], baixo: [12, 17] };
const OITAVAS = [0, -1, 1, -2, 2, -3, -4];

const fimDe = (n: NotaDoSolo) => n.em + n.dura;

/** Corta onde há mais tempo entre uma nota e a seguinte. Empatado, no meio. */
function partir(frase: NotaDoSolo[]): NotaDoSolo[][] {
  if (frase.length <= CABEM_NA_FRASE) return [frase];
  const espera = (i: number) => Math.round((frase[i]!.em - frase[i - 1]!.em) * 100);
  const doMeio = (i: number) => Math.abs(i - frase.length / 2);
  const cortes = frase.map((_, i) => i).slice(MENOR_PEDACO, frase.length - MENOR_PEDACO + 1);
  const corte = cortes.sort((a, b) => espera(b) - espera(a) || doMeio(a) - doMeio(b))[0]!;
  return [...partir(frase.slice(0, corte)), ...partir(frase.slice(corte))];
}

export function frasesDoSolo(notas: NotaDoSolo[]): NotaDoSolo[][] {
  const frases: NotaDoSolo[][] = [];
  for (const n of notas.filter((x) => Number.isInteger(x.nota) && x.em >= 0 && x.dura > 0).sort((a, b) => a.em - b.em)) {
    const anterior = frases.at(-1)?.at(-1);
    if (anterior && n.em - fimDe(anterior) < PAUSA) frases.at(-1)!.push(n);
    else frases.push([n]);
  }
  return frases.flatMap(partir);
}

/** Uma frase no braço, com a mão perto de onde estava. Quando ela precisa andar, cada nota vai para o lugar mais fácil. */
function noBracoPertoDe(notas: number[], afinacao: number[], ateACasa: number, antes: number | null) {
  const semDedo = (l: Parameters<typeof dedosDaMao>[0]) => (dedosDaMao(l) ? 0 : 1);
  const longe = (primeira: number) => (antes === null ? primeira : Math.abs(primeira - antes));
  const melhor = posicoesDaMao(notas, afinacao, ateACasa).sort((a, b) => semDedo(a.lugares) - semDedo(b.lugares) || longe(a.primeira) - longe(b.primeira))[0];
  return melhor ?? { primeira: antes, lugares: notas.map((n) => maisPertoDaPonta(n, afinacao)) };
}

/** Nulo quando não há nota ou o solo não cabe no instrumento em oitava nenhuma. */
export function soloNoInstrumento(notas: NotaDoSolo[], onde: Exclude<OndeVer, 'nome'>): SoloNoInstrumento | null {
  const frases = frasesDoSolo(notas);
  if (!frases.length) return null;
  const noTempo = (quadro: Quadro, frase: NotaDoSolo[]): FraseDoSolo => ({
    quadro: comORitmo(quadro, frase.map((n) => ({ em: n.em * 1000, ate: fimDe(n) * 1000 })), Infinity), notas: frase, de: frase[0]!.em, ate: Math.max(...frase.map(fimDe)),
    duvidas: [...new Set(frase.filter((n) => (n.certeza ?? 1) < DUVIDA).map((n) => n.nota))],
  });
  if (onde === 'teclado') return { oitavas: 0, frases: frases.map((f) => noTempo(umaTeclaPorVez('A frase', f.map((n) => n.nota)), f)) };
  const afinacao = onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const cabe = ATE_A_CASA[onde].flatMap((ateACasa) => OITAVAS.map((oitavas) => ({ ateACasa, oitavas })))
    .find((c) => frases.flat().every(({ nota }) => nota + c.oitavas * 12 >= afinacao[0]! && nota + c.oitavas * 12 <= afinacao.at(-1)! + c.ateACasa));
  if (!cabe) return null;
  const { ateACasa, oitavas } = cabe;
  let mao: number | null = null;
  return { oitavas, frases: frases.map((f) => {
    const { primeira, lugares } = noBracoPertoDe(f.map((n) => n.nota + oitavas * 12), afinacao, ateACasa, mao);
    mao = primeira;
    return noTempo(umLugarPorVez('A frase', afinacao, lugares), f);
  }) };
}

export const minutos = (segundos: number) => `${Math.floor(segundos / 60)}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;

/** Vazio quando está na altura da gravação. */
export const fraseDaOitava = (oitavas: number) => (oitavas ? tr('Para caber aqui, o solo está {0} {1} da gravação.', Math.abs(oitavas) === 1 ? tr('uma oitava') : `${Math.abs(oitavas)} oitavas`, oitavas < 0 ? 'abaixo' : 'acima') : '');

/** O pedaço da gravação que repete para estudar a frase: um respiro para se preparar antes e a última nota inteira no fim. */
export const pedacoDaFrase = ({ de, ate }: Pick<FraseDoSolo, 'de' | 'ate'>): { de: number; ate: number } => ({ de: Math.max(0, de - 0.5), ate: ate + 0.3 });
