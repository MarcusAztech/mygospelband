import type { NivelOuvido, PerguntaTonica, RodadaTonica } from '@mgb/contratos';
import { sorteio } from './ouvido.js';

/*
 * Achar o tom de quem começou a cantar sem avisar: ouvir a frase, sentir onde ela descansa e dizer a nota.
 * As melodias foram escritas para o treino, nunca copiadas de música. Sem banco: a mesma semente dá sempre a mesma rodada.
 */

/** Semitons acima da tônica e quantos tempos dura. */
type Melodia = [semitons: number, tempos: number][];

/*
 * Cada melodia precisa caber num tom só: a do maior passa pela quarta, pela quinta e pela sétima; a do menor, pela terça e pela sétima maior.
 * O teste confere isso contra os 24 tons.
 */
const DESCANSA: Melodia[] = [
  [[-5, 1], [0, 2], [2, 1], [4, 2], [5, 1], [4, 1], [2, 1], [-1, 1], [0, 3]],
  [[0, 1], [4, 1], [7, 2], [9, 1], [7, 1], [5, 1], [4, 1], [2, 1], [-1, 1], [0, 3]],
  [[7, 2], [5, 1], [4, 1], [5, 1], [2, 1], [-1, 1], [2, 1], [0, 3]],
  [[0, 2], [-1, 1], [0, 1], [2, 1], [4, 1], [7, 1], [5, 2], [2, 1], [0, 3]],
  [[4, 2], [2, 1], [0, 1], [-5, 1], [-1, 1], [2, 1], [5, 1], [4, 1], [2, 1], [0, 3]],
  [[-5, 1], [-3, 1], [-1, 1], [0, 2], [4, 1], [2, 1], [5, 1], [4, 1], [2, 1], [0, 3]],
  [[4, 1], [7, 2], [5, 1], [4, 1], [0, 1], [2, 2], [-1, 1], [0, 3]],
];
/** Param noutra nota, como a frase que ainda vai continuar. */
const FICA_NO_AR: Melodia[] = [
  [[0, 2], [2, 1], [4, 1], [7, 1], [5, 1], [4, 1], [-1, 1], [0, 2], [2, 3]],
  [[-5, 1], [0, 2], [-1, 1], [0, 1], [4, 2], [5, 1], [4, 1], [0, 1], [7, 3]],
  [[4, 1], [5, 1], [7, 2], [4, 1], [0, 2], [-1, 1], [0, 1], [2, 1], [4, 3]],
  [[7, 1], [4, 1], [0, 2], [2, 1], [-1, 1], [0, 2], [5, 1], [4, 1], [2, 3]],
  [[0, 1], [-1, 1], [0, 2], [7, 1], [5, 1], [4, 1], [0, 2], [2, 1], [-1, 3]],
  [[0, 2], [4, 1], [5, 1], [4, 1], [2, 1], [0, 1], [-1, 1], [0, 1], [4, 1], [7, 3]],
];
const MENORES: Melodia[] = [
  [[-5, 1], [0, 2], [2, 1], [3, 2], [2, 1], [0, 1], [-1, 1], [0, 3]],
  [[7, 2], [8, 1], [7, 1], [5, 1], [3, 1], [2, 1], [-1, 1], [0, 3]],
  [[0, 2], [-1, 1], [0, 1], [3, 1], [2, 1], [5, 1], [3, 1], [7, 3]],
  [[0, 1], [3, 1], [7, 2], [5, 1], [3, 1], [2, 1], [-1, 1], [0, 1], [3, 3]],
  [[3, 2], [2, 1], [0, 1], [-1, 1], [0, 2], [5, 1], [3, 1], [2, 3]],
];

const SEGUNDOS_POR_TEMPO = 0.55;
const MAIORES_COMUNS = [0, 2, 5, 7, 9];
const TODOS = Array.from({ length: 12 }, (_, i) => i);
const NIVEIS: Record<NivelOuvido, { sorteia: [Melodia[], quantas: number, menor: boolean][]; tons: number[] }> = {
  1: { sorteia: [[DESCANSA, 6, false]], tons: MAIORES_COMUNS },
  2: { sorteia: [[DESCANSA, 2, false], [FICA_NO_AR, 4, false]], tons: [...MAIORES_COMUNS, 3, 4, 10] },
  3: { sorteia: [[FICA_NO_AR, 3, false], [MENORES, 3, true]], tons: TODOS },
};

const TONS_MAIORES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const TONS_MENORES = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
const FALADAS: Record<string, string> = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
const falar = (tom: string) => `${FALADAS[tom[0]!]}${tom[1] === '#' ? '#' : tom[1] === 'b' ? '♭' : ''}`;

/** A tônica entre o Sol abaixo do Dó central e o Fá# acima dele: a frase fica onde quase toda voz alcança. */
const naRegiaoDaVoz = (classe: number) => (classe >= 7 ? 48 : 60) + classe;

function montarPergunta(id: string, melodia: Melodia, tonica: number, menor: boolean): PerguntaTonica {
  const tom = (menor ? TONS_MENORES : TONS_MAIORES)[tonica]!;
  let tempo = 0;
  return {
    id, tonica, menor, tom, tomFalado: `${falar(tom)} ${menor ? 'menor' : 'maior'}`, terminaNaTonica: melodia.at(-1)![0] === 0,
    melodia: melodia.map(([semitons, tempos]) => {
      const em = tempo * SEGUNDOS_POR_TEMPO;
      tempo += tempos;
      return { nota: naRegiaoDaVoz(tonica) + semitons, em, dura: tempos * SEGUNDOS_POR_TEMPO };
    }),
  };
}

export function montarRodadaDeTonica(semente: number, nivel: NivelOuvido): RodadaTonica {
  const embaralhar = sorteio(semente);
  const { sorteia, tons } = NIVEIS[nivel];
  const melodias = embaralhar(sorteia.flatMap(([lista, quantas, menor]) => embaralhar(lista).slice(0, quantas).map((m) => ({ m, menor }))));
  const ordem = embaralhar(tons);
  return {
    nivel, perguntaModo: nivel === 3,
    perguntas: melodias.map(({ m, menor }, i) => montarPergunta(`t${i + 1}`, m, ordem[i % ordem.length]!, menor)),
  };
}
