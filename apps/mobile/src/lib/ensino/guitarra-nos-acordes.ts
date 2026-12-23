import { AFINACAO_VIOLAO, type AcordeLido, type Forma, lerAcorde } from '../musicas/acorde';
import { toquesDoCompasso } from './acompanhar-no-teclado';
import { notasDaForma } from './avaliacao';
import type { SomDaBatida } from './batidas';
import { type CompassoDaBanda, type JeitoDaBanda, sonsDoCompasso, TEMPOS } from './improviso';
import { tresNotas } from './vozes-de-apoio';

/** O que a guitarra toca nos acordes da pessoa sem embolar com violão e teclado. Sem som nem tela. */

export type FormaDaGuitarra = 'pequenos' | 'power';
export type JeitoDaGuitarra = 'segurar' | 'por-tempo' | 'quebrado' | 'colcheias';
export const JEITOS_DA_GUITARRA: Record<FormaDaGuitarra, JeitoDaGuitarra[]> = {
  pequenos: ['segurar', 'por-tempo', 'quebrado'], power: ['segurar', 'por-tempo', 'colcheias'],
};

const CASA_MAIS_ALTA = 12;
/** Da casa 1 à 5 já é a mão bem aberta. */
const ABERTURA = 4;
/** Onde as aulas começam: a mão fica à vontade dali para os dois lados. */
const PERTO_DA_CASA = 3;

const casasPara = (classe: number, corda: number) => Array.from({ length: CASA_MAIS_ALTA + 1 }, (_, casa) => casa).filter((casa) => (AFINACAO_VIOLAO[corda]! + casa) % 12 === classe);
const presas = (forma: Forma) => forma.filter((c): c is number => !!c);

/** Três notas nas três cordas finas, uma por corda. */
function pequenos(lido: AcordeLido): Forma[] {
  const classes = tresNotas(lido);
  const todas = (corda: number) => classes.flatMap((c) => casasPara(c, corda).map((casa) => ({ c, casa })));
  return todas(3).flatMap((a) => todas(4).flatMap((b) => todas(5).flatMap((c): Forma[] => {
    const forma: Forma = [null, null, null, a.casa, b.casa, c.casa];
    const inteiro = new Set([a.c, b.c, c.c]).size === classes.length;
    // Corda solta só com a mão no começo do braço: lá em cima ela soa separada das outras.
    const soltaLonge = forma.includes(0) && Math.max(...presas(forma), 0) > ABERTURA;
    return inteiro && !soltaLonge && abertura(forma) <= ABERTURA ? [forma] : [];
  })));
}

/** A fundamental na 6ª ou na 5ª corda, com a quinta e a oitava. */
function power({ raiz, intervalos }: AcordeLido): Forma[] {
  const quinta = [7, 6, 8].find((i) => intervalos.includes(i)) ?? 7;
  return [0, 1].flatMap((corda) => casasPara(raiz, corda).filter((casa) => casa + 2 <= CASA_MAIS_ALTA).map((casa) => {
    const forma: Forma = Array<number | null>(6).fill(null);
    forma[corda] = casa; forma[corda + 1] = casa + quinta - 5; forma[corda + 2] = casa + 2;
    return forma;
  }));
}

/** O power chord soa igual em dois lugares do braço: o mais perto da pestana pesa mais e cansa menos. */
const PESO_DA_CASA = 0.2;

const media = (forma: Forma) => { const p = forma.filter((c) => c !== null); return p.reduce((s, c) => s + c, 0) / p.length; };
const abertura = (forma: Forma) => { const p = presas(forma); return p.length ? Math.max(...p) - Math.min(...p) : 0; };

/** Cada acorde na forma mais perto da anterior; entre duas iguais de perto, a mais fechada. */
export function formasDaGuitarra(acordes: string[], tipo: FormaDaGuitarra): Forma[] {
  let onde = PERTO_DA_CASA;
  let antes: Forma | null = null;
  return acordes.map((a) => {
    const custo = (f: Forma): number => {
      const anda = antes && tipo === 'pequenos' ? f.reduce<number>((s, c, i) => s + (c === null ? 0 : Math.abs(c - antes![i]!)), 0) / 3 : Math.abs(media(f) - onde);
      return anda + abertura(f) * 0.25 + (tipo === 'power' ? media(f) * PESO_DA_CASA : 0);
    };
    const lido = lerAcorde(a)!;
    const forma = (tipo === 'power' ? power(lido) : pequenos(lido)).reduce((melhor, f) => (custo(f) < custo(melhor) ? f : melhor));
    antes = forma;
    onde = media(forma);
    return forma;
  });
}

export const notasDaGuitarra = (forma: Forma) => notasDaForma(AFINACAO_VIOLAO, forma);

/** Em que pulso a guitarra toca. As colcheias saem curtas, como com a mão encostada na ponte. */
export function toquesDaGuitarra(forma: Forma, jeito: JeitoDaGuitarra, compasso: CompassoDaBanda): { tempo: number; notas: number[]; dura: number }[] {
  const notas = notasDaGuitarra(forma);
  if (jeito !== 'colcheias') return toquesDoCompasso({ esquerda: notas[0]!, direita: notas }, jeito, compasso).filter((t) => t.mao === 'D');
  const divide = compasso === '6/8' ? 3 : 2;
  return Array.from({ length: TEMPOS[compasso] * divide }, (_, i) => ({ tempo: i / divide, notas, dura: 0.6 / divide }));
}

const VOLUME = { junto: 0.36, uma: 0.22 };

/** A banda sem os acordes dela, com a guitarra no lugar ou, quando a pessoa toca, sem nada. */
export function sonsDaGuitarra(acorde: string, forma: Forma, jeito: JeitoDaGuitarra, bpm: number, compasso: CompassoDaBanda, tocaAGuitarra: boolean, daBanda: JeitoDaBanda = 'comum'): SomDaBatida[] {
  const tempo = 60 / bpm;
  const toques = tocaAGuitarra ? toquesDaGuitarra(forma, jeito, compasso) : [];
  return [
    ...sonsDoCompasso(acorde, bpm, compasso, 'acordes', daBanda),
    ...toques.flatMap((t) => t.notas.map((nota): SomDaBatida => ({ nota, em: t.tempo * tempo, dura: t.dura * tempo * 0.95, volume: t.notas.length > 1 ? VOLUME.junto / t.notas.length : VOLUME.uma }))),
  ];
}
