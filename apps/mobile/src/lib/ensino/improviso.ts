import { transporAcorde } from '@mgb/contratos';
import { lerAcorde, notasNoTeclado } from '../musicas/acorde';
import type { SomDaBatida } from './batidas';

/** O acompanhamento para improvisar com a escala, sem som nem tela. */

export type CompassoDaBanda = '4/4' | '3/4' | '6/8';
/** Pulsos de cada compasso. No 6/8 o pulso é a semínima pontuada. */
export const TEMPOS: Record<CompassoDaBanda, number> = { '4/4': 4, '3/4': 3, '6/8': 2 };
/** Em que pulso cai cada peça, e em quantas partes o chimbal divide o pulso. */
const LEVADAS: Record<CompassoDaBanda, { bumbo: number[]; caixa: number[]; baixo: number[]; divide: 2 | 3 }> = {
  '4/4': { bumbo: [0, 2], caixa: [1, 3], baixo: [0, 2], divide: 2 },
  '3/4': { bumbo: [0], caixa: [1, 2], baixo: [0], divide: 2 },
  '6/8': { bumbo: [0], caixa: [1], baixo: [0, 1], divide: 3 },
};

export type ParteDaBanda = 'bateria' | 'baixo' | 'acordes';

/** Cliques antes de a banda entrar. Um compasso, ou dois no 6/8, que sozinho seria curto demais. */
export const contagemDe = (compasso: CompassoDaBanda) => (compasso === '6/8' ? 2 : 1) * TEMPOS[compasso];

/** Só acordes do próprio tom: nenhuma nota da escala fica errada. Escritos em Dó maior e em Lá menor. */
const EM_DO = [['C', 'G', 'Am', 'F'], ['Am', 'F', 'C', 'G'], ['C', 'F', 'C', 'G']];
const EM_LA_MENOR = [['Am', 'F', 'C', 'G'], ['Am', 'G', 'F', 'G'], ['Am', 'Dm', 'Am', 'Em']];

export function caminhosDoTom(tom: string): string[][] {
  const menor = tom.endsWith('m');
  const semitons = (lerAcorde(tom)!.raiz - (menor ? 9 : 0) + 12) % 12;
  return (menor ? EM_LA_MENOR : EM_DO).map((c) => c.map((acorde) => (semitons ? transporAcorde(acorde, semitons, tom) : acorde)));
}

/** Um compasso: bateria simples, baixo no começo de cada metade e o acorde por baixo, sem cobrir quem toca. `fora` é a parte que a pessoa faz no lugar da banda. */
export function sonsDoCompasso(acorde: string, bpm: number, compasso: CompassoDaBanda = '4/4', fora: ParteDaBanda | null = null): SomDaBatida[] {
  const tempo = 60 / bpm;
  const tempos = TEMPOS[compasso];
  const levada = LEVADAS[compasso];
  const lido = lerAcorde(acorde)!;
  const baixo = 28 + ((lido.baixo - 28) % 12 + 12) % 12;
  const duraBaixo = (tempos / levada.baixo.length) * 0.9;
  const pecas = (peca: 'bumbo' | 'caixa' | 'chimbal', onde: number[], volume: number) => onde.map((t) => ({ peca, em: t * tempo, volume }));
  const partes: Record<ParteDaBanda, SomDaBatida[]> = {
    acordes: notasNoTeclado(lido).map((nota) => ({ nota: nota > 67 ? nota - 12 : nota, em: 0, dura: tempos * tempo, volume: 0.05 })),
    baixo: levada.baixo.map((t) => ({ nota: baixo, em: t * tempo, dura: duraBaixo * tempo, volume: 0.22 })),
    bateria: [
      ...pecas('bumbo', levada.bumbo, 0.6), ...pecas('caixa', levada.caixa, 0.5),
      ...pecas('chimbal', Array.from({ length: tempos * levada.divide }, (_, i) => i / levada.divide), 0.25),
    ],
  };
  return (['acordes', 'baixo', 'bateria'] as const).flatMap((parte) => (parte === fora ? [] : partes[parte]));
}

/** As notas do acorde que estão na escala desenhada (`classes`, de 0 a 11). */
export function notasParaDescansar(acorde: string, classes: number[]): string {
  const { raiz, intervalos, nomes } = lerAcorde(acorde)!;
  const notas = intervalos.map((i) => (raiz + i) % 12).filter((n) => classes.includes(n)).map((n) => nomes[n]!);
  return notas.length > 1 ? `${notas.slice(0, -1).join(', ')} ou ${notas.at(-1)}` : notas.join('');
}
