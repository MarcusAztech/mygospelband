import { AFINACAO_VIOLAO, type Forma, formaNoViolao, lerAcorde } from '../musicas/acorde';
import { notasDaForma } from './avaliacao';
import type { SomDaBatida } from './batidas';
import { type CompassoDaBanda, type JeitoDaBanda, sonsDoCompasso, TEMPOS } from './improviso';
import type { CapoDaSequencia } from './sequencia';

/** O que o violão faz nos acordes da pessoa: a forma, a batida e o dedilhado. Sem som nem tela. */

export type JeitoDoViolao = 'aberta' | 'batida' | 'dedilhado';
export const JEITOS_DO_VIOLAO: JeitoDoViolao[] = ['aberta', 'batida', 'dedilhado'];

/** `nome` é o acorde que a mão faz; com capotraste, não é o que soa. `forma` é nula quando nenhuma cabe na mão. */
export interface AcordeNoViolao { nome: string; forma: Forma | null; notas: number[] }
export type Dedo = 'P' | 'I' | 'M' | 'A';
/** `tempo` e `dura` em pulsos do compasso. */
export interface ToqueDoViolao { tempo: number; notas: number[]; dura: number; sentido?: 'baixo' | 'cima'; dedo?: Dedo }

export function formasDoViolao(acordes: string[], capo: CapoDaSequencia | null = null): AcordeNoViolao[] {
  return (capo?.formas ?? acordes).map((nome) => {
    const forma = formaNoViolao(lerAcorde(nome)!);
    return { nome, forma, notas: forma ? notasDaForma(AFINACAO_VIOLAO, forma).map((n) => n + (capo?.casa ?? 0)) : [] };
  });
}

/** Um desenho por compasso, uma letra por colcheia. "B" desce, "C" sobe e "." não toca, como nas aulas; no dedilhado, a letra é o dedo. */
const DESENHOS: Record<CompassoDaBanda, { divide: number } & Record<JeitoDoViolao, string>> = {
  '4/4': { divide: 2, aberta: 'B.B.B.B.', batida: 'B.BC.CBC', dedilhado: 'PIMIAIMI' },
  '3/4': { divide: 2, aberta: 'B.B.B.', batida: 'B.BCBC', dedilhado: 'PIMAMI' },
  '6/8': { divide: 3, aberta: 'B..B..', batida: 'B.BCBC', dedilhado: 'PIMAMI' },
};
const FINAS = 3;

/** `notas` da corda mais grossa para a mais fina. */
export function toquesDoViolao(notas: number[], jeito: JeitoDoViolao, compasso: CompassoDaBanda): ToqueDoViolao[] {
  if (!notas.length) return [];
  const { divide, ...desenhos } = DESENHOS[compasso];
  const finas = notas.slice(-FINAS);
  const corda = { P: notas[0]!, I: finas[0]!, M: finas[1] ?? finas[0]!, A: finas.at(-1)! };
  const golpes = [...desenhos[jeito]].flatMap((letra, i) => (letra === '.' ? [] : [{ letra, tempo: i / divide }]));
  return golpes.map(({ letra, tempo }, i): ToqueDoViolao => {
    // No dedilhado cada corda continua soando; na batida, a próxima palhetada corta.
    if (jeito === 'dedilhado') return { tempo, dedo: letra as Dedo, notas: [corda[letra as Dedo]], dura: TEMPOS[compasso] - tempo };
    const cima = letra === 'C';
    return { tempo, sentido: cima ? 'cima' : 'baixo', notas: cima ? [...finas].reverse() : notas, dura: (golpes[i + 1]?.tempo ?? TEMPOS[compasso]) - tempo };
  });
}

/** Tempo que a mão leva de uma corda à outra. */
const ENTRE_CORDAS = 0.012;
const VOLUME = { baixo: 0.11, cima: 0.09, dedo: 0.16 };

/** A banda sem os acordes dela, com o violão no lugar ou, quando a pessoa toca, sem nada. Sem forma para o acorde, a banda toca ele. */
export function sonsDoViolao(acorde: string, notas: number[], jeito: JeitoDoViolao, bpm: number, compasso: CompassoDaBanda, tocaOViolao: boolean, daBanda: JeitoDaBanda = 'comum'): SomDaBatida[] {
  const tempo = 60 / bpm;
  return [
    ...sonsDoCompasso(acorde, bpm, compasso, notas.length || !tocaOViolao ? 'acordes' : null, daBanda),
    ...(tocaOViolao ? toquesDoViolao(notas, jeito, compasso) : []).flatMap((t) => t.notas.map((nota, k): SomDaBatida => (
      { nota, em: t.tempo * tempo + k * ENTRE_CORDAS, dura: t.dura * tempo - k * ENTRE_CORDAS, volume: VOLUME[t.sentido ?? 'dedo'] }))),
  ];
}
