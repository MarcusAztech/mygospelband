import { transporAcorde } from '@mgb/contratos';
import { lerAcorde, notasNoTeclado } from '../musicas/acorde';
import type { SomDaBatida } from './batidas';

/** O acompanhamento para improvisar com a escala, sem som nem tela. */

export const TEMPOS = 4;
/** Só acordes do próprio tom: nenhuma nota da escala fica errada. Escritos em Dó maior e em Lá menor. */
const EM_DO = [['C', 'G', 'Am', 'F'], ['Am', 'F', 'C', 'G'], ['C', 'F', 'C', 'G']];
const EM_LA_MENOR = [['Am', 'F', 'C', 'G'], ['Am', 'G', 'F', 'G'], ['Am', 'Dm', 'Am', 'Em']];

export function caminhosDoTom(tom: string): string[][] {
  const menor = tom.endsWith('m');
  const semitons = (lerAcorde(tom)!.raiz - (menor ? 9 : 0) + 12) % 12;
  return (menor ? EM_LA_MENOR : EM_DO).map((c) => c.map((acorde) => (semitons ? transporAcorde(acorde, semitons, tom) : acorde)));
}

/** Um compasso de 4/4: bateria simples, baixo no 1 e no 3 e o acorde por baixo, sem cobrir quem improvisa. */
export function sonsDoCompasso(acorde: string, bpm: number): SomDaBatida[] {
  const tempo = 60 / bpm;
  const lido = lerAcorde(acorde)!;
  const baixo = 28 + ((lido.baixo - 28) % 12 + 12) % 12;
  const pecas = (peca: 'bumbo' | 'caixa' | 'chimbal', onde: number[], volume: number) => onde.map((t) => ({ peca, em: t * tempo, volume }));
  return [
    ...notasNoTeclado(lido).map((nota) => ({ nota: nota > 67 ? nota - 12 : nota, em: 0, dura: TEMPOS * tempo, volume: 0.05 })),
    ...[0, 2].map((t) => ({ nota: baixo, em: t * tempo, dura: 1.8 * tempo, volume: 0.22 })),
    ...pecas('bumbo', [0, 2], 0.6), ...pecas('caixa', [1, 3], 0.5),
    ...pecas('chimbal', Array.from({ length: TEMPOS * 2 }, (_, i) => i / 2), 0.25),
  ];
}

/** As notas do acorde que estão na escala desenhada (`classes`, de 0 a 11). */
export function notasParaDescansar(acorde: string, classes: number[]): string {
  const { raiz, intervalos, nomes } = lerAcorde(acorde)!;
  const notas = intervalos.map((i) => (raiz + i) % 12).filter((n) => classes.includes(n)).map((n) => nomes[n]!);
  return notas.length > 1 ? `${notas.slice(0, -1).join(', ')} ou ${notas.at(-1)}` : notas.join('');
}
