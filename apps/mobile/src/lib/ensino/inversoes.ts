import { tr } from '@/lib/idioma';
export interface Troca {
  /** `outro`: as notas não formam o acorde pedido. */
  resultado: 'perto' | 'longe' | 'outro';
  /** Teclas que os três dedos andaram, somadas, contando brancas e pretas. */
  andou: number;
  minimo: number;
}

const emOrdem = (notas: number[]) => [...notas].sort((a, b) => a - b);
const classes = (notas: number[]) => emOrdem(notas.map((n) => n % 12)).join();
const quanto = (de: number[], para: number[]) => emOrdem(para).reduce((s, n, i) => s + Math.abs(n - emOrdem(de)[i]!), 0);

/** `certa` é uma das posições que andam menos; outra que ande o mesmo tanto vale igual. */
export function conferirTroca(de: number[], certa: number[], tocadas: number[]): Troca {
  const [andou, minimo] = [quanto(de, tocadas), quanto(de, certa)];
  return { resultado: classes(tocadas) !== classes(certa) ? 'outro' : andou <= minimo ? 'perto' : 'longe', andou, minimo };
}

const teclas = (n: number) => `${n} ${n === 1 ? 'tecla' : 'teclas'}`;

export function recadoDaTroca(nome: string, { resultado, andou, minimo }: Troca): string {
  if (resultado === 'outro') return tr('Essas três notas não formam {0}. Tente de novo.', nome);
  if (resultado === 'longe') return tr('É {0}, mas longe. Somando os três dedos, a mão andou {1}. Dá para andar só {2}.', nome, teclas(andou), minimo);
  return tr('É {0}, bem perto. Somando os três dedos, a mão andou {1}.', nome, teclas(andou));
}

/** De primeira vale 100; pedir para ver a resposta zera a troca. */
export const notaDaTroca = (erros: number, viu: boolean) => (viu ? 0 : Math.max(10, 100 - erros * 30));
export const notaDasTrocas = (notas: number[]) => (notas.length ? Math.round(notas.reduce((s, n) => s + n, 0) / notas.length) : 0);
