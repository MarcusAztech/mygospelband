import type { Exercicio } from '@mgb/contratos';
import type { FraseDoSolo } from './solo-no-instrumento';

/** O meio da região em que os exercícios de canto são escritos: a voz aguda canta uma oitava acima. */
const MEIO_DA_VOZ = 54;
const OITAVA = 12;

/** A frase para ouvir e cantar devagar, na oitava em que a voz alcança. */
export function fraseParaCantar({ quadro, de }: FraseDoSolo): Extract<Exercicio, { tipo: 'cantar' }> {
  const notas = quadro.sons.flatMap((s) => ('nota' in s ? [s.nota] : []));
  const meio = (Math.min(...notas) + Math.max(...notas)) / 2;
  const muda = Math.round((MEIO_DA_VOZ - meio) / OITAVA) * OITAVA;
  return { id: `solo-${de}`, tipo: 'cantar', instrucao: '', notas: notas.map((n) => n + muda), toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' };
}
