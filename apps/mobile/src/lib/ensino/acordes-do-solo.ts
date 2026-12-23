import { lerAcorde, notasNoTeclado } from '../musicas/acorde';
import type { Quadro } from './aula-no-instrumento';
import type { FraseDoSolo } from './solo-no-instrumento';

/** Os acordes da gravação por baixo de uma frase do solo: sobre o que ela é tocada. Sem React, para poder testar. */

/** `em` é o segundo da gravação em que o acorde começa. */
export interface AcordeDaGravacao { nome: string; em: number }

/** Todas as notas do acorde juntas, mais baixas que o solo. */
const VOLUME = 0.24;
const OITAVA = 12;

/** Contados do começo da frase. O que já soava antes entra no zero. */
export function acordesDaFrase(acordes: AcordeDaGravacao[], { de, ate }: Pick<FraseDoSolo, 'de' | 'ate'>): AcordeDaGravacao[] {
  const emOrdem = acordes.filter((a) => a.em < ate).sort((a, b) => a.em - b.em);
  const jaSoava = emOrdem.findLastIndex((a) => a.em <= de);
  return emOrdem.slice(Math.max(0, jaSoava)).map((a) => ({ nome: a.nome, em: Math.max(0, a.em - de) }))
    .filter((a, i, todos) => a.nome !== todos[i - 1]?.nome);
}

export function comOsAcordes(frase: FraseDoSolo, acordes: AcordeDaGravacao[]): Quadro {
  const daFrase = acordesDaFrase(acordes, frase);
  const fundo = daFrase.flatMap(({ nome, em }, i) => {
    const lido = lerAcorde(nome);
    const notas = lido ? notasNoTeclado(lido) : [];
    const dura = (daFrase[i + 1]?.em ?? frase.ate - frase.de) - em;
    return notas.map((nota) => ({ nota: nota - OITAVA, em, dura, volume: VOLUME / notas.length }));
  });
  return { ...frase.quadro, fundo };
}
