/** Que dedos fazem um acorde no teclado. O 1 é o polegar e o 5 é o mindinho, nas duas mãos. */

const OITAVA = 12;
/** Distâncias entre notas seguidas do acorde, em semitons: vizinhas até um tom, afastadas a partir de uma quarta. */
const VIZINHAS = 2, AFASTADAS = 5;

/** `notas` em ordem, do grave ao agudo. */
function naDireita(notas: number[]): number[] | null {
  if (notas.at(-1)! - notas[0]! > OITAVA) return null;
  const [a = 0, b = 0, c = 0] = notas.slice(1).map((n, i) => n - notas[i]!);
  if (notas.length === 3 && a >= AFASTADAS && b >= AFASTADAS) return null;
  if (notas.length === 3) return b >= AFASTADAS ? [1, 2, 5] : b <= VIZINHAS && a > VIZINHAS ? [1, 4, 5] : [1, 3, 5];
  if (notas.length === 4) return c <= VIZINHAS || b >= AFASTADAS ? [1, 2, 4, 5] : [1, 2, 3, 5];
  return null;
}

const juntar = (dedos: number[]) => `${dedos.slice(0, -1).join(', ')} e ${dedos.at(-1)}`;

/** Nulo quando o acorde não é de três ou quatro notas, com ou sem o grave da esquerda, ou quando há mais de um jeito comum. */
export function fraseDosDedos(notas: number[]): string | null {
  const emOrdem = [...notas].sort((x, y) => x - y);
  if (emOrdem.length < 3) return null;
  const comEsquerda = emOrdem.at(-1)! - emOrdem[0]! > OITAVA;
  const dedos = naDireita(comEsquerda ? emOrdem.slice(1) : emOrdem);
  return dedos && `Dedos: ${comEsquerda ? '5 na mão esquerda; ' : ''}${juntar(dedos)} na mão direita`;
}
