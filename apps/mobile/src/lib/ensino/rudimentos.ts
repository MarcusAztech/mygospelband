import { tr } from '@/lib/idioma';
import type { SomDaBatida } from './batidas';

/** Exercícios de mão para a bateria: que mão dá cada toque, sem som nem tela. */

export type Mao = 'D' | 'E';
export interface Rudimento {
  id: string;
  nome: string;
  explica: string;
  /** Um compasso, começando pela direita. */
  maos: string;
  /** Pulsos no compasso; os toques se dividem por igual entre eles. */
  tempos: number;
  /** Os toques mais fortes, a partir de zero. */
  acentos: number[];
}

export const RUDIMENTOS: Rudimento[] = [
  { id: 'simples', nome: tr('Toque simples'), explica: tr('Uma mão de cada vez. As duas precisam soar iguais.'), maos: 'DEDE'.repeat(4), tempos: 4, acentos: [0, 4, 8, 12] },
  { id: 'duplo', nome: tr('Toque duplo'), explica: tr('Dois em cada mão. O segundo toque costuma sair fraco: deixe igual ao primeiro.'), maos: 'DDEE'.repeat(4), tempos: 4, acentos: [0, 4, 8, 12] },
  { id: 'paradiddle', nome: tr('Paradiddle'), explica: tr('Junta o simples e o duplo. A cada tempo, a mão que começa troca.'), maos: 'DEDDEDEE'.repeat(2), tempos: 4, acentos: [0, 4, 8, 12] },
  { id: 'acento-que-anda', nome: tr('Acento que anda'), explica: tr('Mãos alternadas, e o toque forte cai em um lugar diferente a cada tempo.'), maos: 'DEDE'.repeat(4), tempos: 4, acentos: [0, 5, 10, 15] },
  { id: 'paradiddle-duplo', nome: tr('Paradiddle duplo'), explica: tr('Seis toques por tempo, bom para músicas em 6/8. A mão que começa troca a cada tempo.'), maos: 'DEDEDDEDEDEE', tempos: 2, acentos: [0, 6] },
  { id: 'paradiddle-diddle', nome: tr('Paradiddle-diddle'), explica: tr('Seis toques por tempo, também para o 6/8. A mesma mão começa sempre: treine dos dois lados.'), maos: 'DEDDEE'.repeat(2), tempos: 2, acentos: [0, 6] },
];

const OUTRA = { D: 'E', E: 'D' } as const;
export const maosDe = (r: Rudimento, pelaEsquerda: boolean): Mao[] => ([...r.maos] as Mao[]).map((m) => (pelaEsquerda ? OUTRA[m] : m));

/** Um compasso. O pulso fica sempre; `exemplo` soma os toques na caixa. */
export function sonsDoRudimento(r: Rudimento, bpm: number, exemplo: boolean): SomDaBatida[] {
  const tempo = 60 / bpm;
  const porTempo = r.maos.length / r.tempos;
  return [
    { peca: 'bumbo', em: 0, volume: 0.6 },
    ...Array.from({ length: r.tempos }, (_, t) => ({ peca: 'chimbal' as const, em: t * tempo, volume: 1 })),
    ...(exemplo ? Array.from(r.maos, (_, i) => ({ peca: 'caixa' as const, em: (i / porTempo) * tempo, volume: r.acentos.includes(i) ? 0.8 : 0.3 })) : []),
  ];
}
