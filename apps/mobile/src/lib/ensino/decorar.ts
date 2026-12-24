import { tr } from '@/lib/idioma';
import type { NivelOuvido, TrechoParaDecorar } from '@mgb/contratos';
import type { Escritos } from './tirar-cifra';

/** Regras de decorar os acordes de uma música, sem som nem tela. */

export interface Decorado { pontos: number; de: number }

export function comecarFolha({ certos, dados }: TrechoParaDecorar): { escritos: Escritos; lugar: number } {
  const escritos = certos.map((c, i) => (dados.includes(i) ? c : null));
  return { escritos, lugar: Math.max(0, escritos.indexOf(null)) };
}

/** `espiou`: olhou os acordes quando era para vir de cabeça. */
export function conferirDecorado({ certos: certa, dados }: TrechoParaDecorar, escritos: Escritos, espiou: boolean): Decorado & { certos: boolean[] } {
  const certos = certa.map((c, i) => escritos[i] === c);
  const escondidos = certos.filter((_, i) => !dados.includes(i));
  return { certos, pontos: escondidos.filter(Boolean).length / (espiou ? 2 : 1), de: escondidos.length };
}

export function notaDeDecorar(feitos: Decorado[]): number {
  const de = feitos.reduce((s, f) => s + f.de, 0);
  return de ? Math.round((feitos.reduce((s, f) => s + f.pontos, 0) / de) * 100) : 0;
}

export const nomeDoTrecho = ({ parte, pedaco, pedacos }: TrechoParaDecorar, etapa: number, total: number) =>
  (!parte ? tr('Trecho {0} de {1}', etapa + 1, total) : pedacos > 1 ? tr('{0}, pedaço {1} de {2}', parte, pedaco, pedacos) : parte);

/** Abaixo disto, a parte ainda não está na cabeça. */
const FIRME = 0.9;

export function fraseDeDecorar(trechos: TrechoParaDecorar[], feitos: Decorado[]): string {
  const [pior] = feitos.map((f, i) => ({ quanto: f.pontos / Math.max(1, f.de), trecho: trechos[i]! })).sort((a, b) => a.quanto - b.quanto);
  if (!pior || pior.quanto >= FIRME) return tr('Tudo de cabeça. Agora toque a música inteira com a cifra virada para baixo.');
  return pior.trecho.parte ? tr('Onde mais escapou: {0}. Toque só essa parte algumas vezes e volte aqui.', pior.trecho.parte) : tr('Olhe de novo com calma e procure o que se repete.');
}

export const NIVEIS_DECORAR: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Você olha, e metade dos acordes some.') },
  2: { nome: tr('Normal'), explica: tr('Você olha, e todos os acordes somem.') },
  3: { nome: tr('Difícil'), explica: tr('Já começa escondido. Olhar antes vale metade.') },
};
