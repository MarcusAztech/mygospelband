import { tr } from '@/lib/idioma';
import type { DedosNasTeclas } from '../dedos-do-acorde';
import { ehPreta } from '../teclas';

/** Onde as mãos ficam no teclado. A medida é a largura de uma tecla branca; x cresce para o agudo e z vem para quem toca. */
export const TECLA = { branca: 6.3, preta: 4, larguraDaPreta: 0.58 };

export type Mao = 'esquerda' | 'direita';
export interface MaoNoTeclado { mao: Mao; /** A nota embaixo de cada dedo, de 1 (polegar) a 5. */ dedos: Partial<Record<number, number>> }
export interface PoseNoTeclado {
  apertadas: number[];
  maos: MaoNoTeclado[];
  /** Num exercício, o que a pessoa já acertou neste passo e a tecla errada. */
  certas?: number[];
  errada?: number | null;
  /** Notas sempre à vista, para a câmera não andar enquanto a pessoa marca. */
  enquadra?: number[];
}

const LUGAR = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
export const xDaTecla = (nota: number) => Math.floor(nota / 12) * 7 + LUGAR[nota % 12]!;

/** A tecla num ponto do teclado; nula fora dele. */
export function notaEm(x: number, z: number): number | null {
  if (z < 0 || z > TECLA.branca) return null;
  const perto = Math.floor(x / 7) * 12;
  const teclas = Array.from({ length: 36 }, (_, i) => perto - 12 + i).filter((n) => n >= 0);
  const preta = z <= TECLA.preta ? teclas.find((n) => ehPreta(n) && Math.abs(xDaTecla(n) - x) <= TECLA.larguraDaPreta / 2) : undefined;
  return preta ?? teclas.find((n) => !ehPreta(n) && Math.abs(xDaTecla(n) - x) <= 0.5) ?? null;
}

/** De um Dó até um Si: as oitavas que cobrem as notas, pelo menos duas. */
export function limitesDoTeclado(notas: number[]): [number, number] {
  const de = Math.floor(Math.min(...notas) / 12) * 12;
  const ate = Math.floor(Math.max(...notas) / 12) * 12 + 11;
  return [de, Math.max(ate, de + 23)];
}

const OITAVA = 12;

/** Trechos em que a mão não sai do lugar: na direita os dedos sobem com as notas, na esquerda descem. */
function posicoesDaMao(notas: number[], dedos: DedosNasTeclas, mao: Mao): number[][] {
  const trechos: number[][] = [];
  for (const nota of notas) {
    const antes = trechos.at(-1)?.at(-1);
    const segue = antes !== undefined && (mao === 'direita' ? dedos[nota]! > dedos[antes]! : dedos[nota]! < dedos[antes]!);
    if (segue) trechos.at(-1)!.push(nota); else trechos.push([nota]);
  }
  return trechos;
}

/**
 * `notas` é tudo o que o desenho mostra e `agora`, o que soa neste instante. Sem `agora`, um acorde fica apertado
 * e uma escala mostra a mão pronta na primeira posição.
 */
export function poseNoTeclado(notas: number[], dedos: DedosNasTeclas | null | undefined, { mao, agora, duasMaos }: { mao?: Mao; agora?: number[] | null; duasMaos?: boolean } = {}): PoseNoTeclado {
  const emOrdem = [...new Set(notas)].sort((a, b) => a - b);
  if (!dedos || emOrdem.some((n) => !dedos[n])) return { apertadas: agora ?? emOrdem, maos: [] };
  // Só o acorde usa as duas mãos: o grave a mais de uma oitava da nota de cima é da esquerda, se quem chama não disser.
  const duas = !mao && emOrdem.length > 1 && (duasMaos ?? emOrdem.at(-1)! - emOrdem[0]! > OITAVA);
  const partes: { mao: Mao; notas: number[] }[] = duas
    ? [{ mao: 'esquerda', notas: emOrdem.slice(0, 1) }, { mao: 'direita', notas: emOrdem.slice(1) }]
    : [{ mao: mao ?? 'direita', notas: emOrdem }];
  let anda = false;
  const maos = partes.map((p) => {
    const trechos = posicoesDaMao(p.notas, dedos, p.mao);
    if (trechos.length > 1) anda = true;
    const aqui = trechos.find((t) => agora?.some((n) => t.includes(n))) ?? trechos[0]!;
    return { mao: p.mao, dedos: Object.fromEntries(aqui.map((n) => [dedos[n]!, n])) };
  });
  return { apertadas: agora ?? (anda || mao ? [] : emOrdem), maos };
}

/** Onde fica cada dedo, de 1 a 5, mesmo o que não toca: entre os vizinhos, ou uma tecla adiante. */
export function xDosDedos({ mao, dedos }: MaoNoTeclado): Record<number, number> {
  const passo = mao === 'direita' ? 1 : -1;
  const postos = [1, 2, 3, 4, 5].filter((d) => dedos[d] !== undefined);
  const x = (d: number) => xDaTecla(dedos[d]!);
  return Object.fromEntries([1, 2, 3, 4, 5].map((d) => {
    const antes = postos.findLast((p) => p <= d), depois = postos.find((p) => p >= d);
    if (antes === undefined) return [d, x(depois!) - (depois! - d) * passo];
    if (depois === undefined) return [d, x(antes) + (d - antes) * passo];
    return [d, antes === depois ? x(d) : x(antes) + ((x(depois) - x(antes)) * (d - antes)) / (depois - antes)];
  }));
}

/** Para o leitor de tela. */
export function dizerMaos({ apertadas, maos, certas = [], errada = null }: PoseNoTeclado, nome: (nota: number) => string): string {
  return [
    ditasAsMaos(apertadas, maos, nome),
    certas.length ? tr('Já tocadas: {0}.', certas.map(nome).join(', ')) : '',
    errada === null ? '' : tr('Tecla errada: {0}.', nome(errada)),
  ].filter(Boolean).join(' ');
}

function ditasAsMaos(apertadas: number[], maos: MaoNoTeclado[], nome: (nota: number) => string): string {
  if (!maos.length) return apertadas.length ? tr('Teclas apertadas: {0}.', apertadas.map(nome).join(', ')) : '';
  return maos.map(({ mao, dedos }) => tr('Mão {0}: {1}.', mao, Object.entries(dedos).sort((a, b) => a[1]! - b[1]!).map(([d, n]) => tr('dedo {0} em {1}', d, nome(n!))).join(', '))).join(' ');
}
