import { tr } from '@/lib/idioma';
import { nomeDoTom } from './achar-tom';
import { caminhosDoTom } from './improviso';

/** Em que tom parece estar uma melodia, só pelas notas dela. Sem React, para poder testar. */

export interface TomDaMelodia { cifra: string; nome: string; /** Um caminho de quatro acordes do tom, para acompanhar. */ acordes: string[] }

/** Com menos do que isto, quase todo tom serve. */
const MINIMO = 5, DIFERENTES = 3;
const MAIOR = [0, 2, 4, 5, 7, 9, 11];
/** O menor usa a sétima abaixada e, quando prepara a volta, a alta. */
const MENOR = [0, 2, 3, 5, 7, 8, 10, 11];
/** Quanto cada grau costuma aparecer em cada modo, segundo os ouvintes (Krumhansl e Kessler, 1982). */
const PESO_MAIOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const PESO_MENOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
/** A melodia costuma descansar em casa no fim, e começar numa nota do acorde de casa. */
const TERMINA_EM_CASA = 0.2, COMECA_NO_ACORDE = 0.05, MAIOR_E_MAIS_COMUM = 0.08;
/** Cada nota que não é do tom pesa contra ele. */
const DE_FORA = 0.2;
/** Até esta distância, os dois tons são possíveis. */
const EMPATE = 0.15;

/** De -1 a 1: o quanto as notas aparecem na mesma medida que o modo pede. */
function parecido(vezes: number[], peso: number[]): number {
  const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const [mv, mp] = [media(vezes), media(peso)];
  const soma = (f: (i: number) => number) => vezes.reduce((s, _, i) => s + f(i), 0);
  return soma((i) => (vezes[i]! - mv) * (peso[i]! - mp)) / Math.sqrt(soma((i) => (vezes[i]! - mv) ** 2) * soma((i) => (peso[i]! - mp) ** 2));
}

const MAIORES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MENORES = ['Cm', 'C#m', 'Dm', tr('Ebm'), 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', tr('Bbm'), 'Bm'];

/** O mais provável primeiro, e um segundo só quando a dúvida é de verdade. Vazio quando as notas não bastam ou não formam um tom. */
export function tonsDaMelodia(notas: number[]): TomDaMelodia[] {
  if (notas.length < MINIMO || new Set(notas.map((n) => n % 12)).size < DIFERENTES) return [];
  const todos = MAIORES.flatMap((_, tonica) => [false, true].map((menor) => {
    const graus = notas.map((n) => (n - tonica + 120) % 12);
    const fora = graus.filter((g) => !(menor ? MENOR : MAIOR).includes(g)).length;
    const vezes = Array.from({ length: 12 }, (_, g) => graus.filter((x) => x === g).length);
    const pontos = -DE_FORA * fora + (menor ? 0 : MAIOR_E_MAIS_COMUM) + parecido(vezes, menor ? PESO_MENOR : PESO_MAIOR) + (graus.at(-1) === 0 ? TERMINA_EM_CASA : 0) + ([0, menor ? 3 : 4, 7].includes(graus[0]!) ? COMECA_NO_ACORDE : 0);
    return { tonica, menor, fora, pontos };
  })).sort((a, b) => b.pontos - a.pontos);
  const melhor = todos[0]!;
  // Uma nota de passagem pode sair do tom. Mais do que isso, não é um tom só.
  return todos.slice(0, 2).filter((t) => t.fora <= Math.min(1, melhor.fora) && melhor.pontos - t.pontos < EMPATE).map(({ tonica, menor }) => {
    const cifra = (menor ? MENORES : MAIORES)[tonica]!;
    return { cifra, nome: nomeDoTom({ tonica, menor }), acordes: caminhosDoTom(cifra)[0]! };
  });
}
