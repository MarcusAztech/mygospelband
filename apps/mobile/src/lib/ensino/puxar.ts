import { tr } from '@/lib/idioma';
import type { NivelOuvido } from '@mgb/contratos';

/** Contas de puxar a música no andamento certo, sem som nem tela. */

/** Dois compassos de quatro: dá para firmar sem virar prova de resistência. */
export const TOQUES_PARA_PUXAR = 8;
/** Diferença, em %, que ninguém na banda percebe. */
const IGUAL = 2;
/** A partir daqui já é outra música. */
const OUTRA = 25;
/** Distância média, em %, entre as batidas de quem não firmou. */
const DESIGUAL = 10;

export interface Puxada {
  nota: number;
  /** O andamento das batidas da pessoa. */
  bateu: number;
  /** O mesmo, contado no pulso da música: quem bateu no dobro fica com a metade. */
  comparado: number;
  retorno: string;
}

const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  return (o[Math.floor((o.length - 1) / 2)]! + o[Math.floor(o.length / 2)]!) / 2;
};

/** Quantas batidas a pessoa deu por pulso. Bater no dobro ou na metade é jeito de contar, não erro de andamento. */
const JEITOS = [
  { vezes: 1, aviso: '' },
  { vezes: 2, aviso: tr(' Você bateu no dobro, e valeu: o pulso é uma batida sim, outra não.') },
  { vezes: 0.5, aviso: tr(' Você bateu na metade, e valeu: o pulso tem mais uma batida entre as suas.') },
  { vezes: 3, aviso: tr(' Você bateu as três partes de cada tempo, e valeu: o pulso é só a primeira.') },
];

export function avaliarPuxada(bpm: number, toques: number[]): Puxada {
  const espacos = toques.slice(1).map((t, i) => t - toques[i]!);
  // A mediana ignora a batida que o aparelho não pegou.
  const meio = mediana(espacos);
  const exato = 60_000 / meio;
  const jeito = JEITOS.reduce((a, b) => (Math.abs(Math.log(exato / b.vezes / bpm)) < Math.abs(Math.log(exato / a.vezes / bpm)) ? b : a));
  const comparado = exato / jeito.vezes;
  const longe = (Math.abs(comparado - bpm) / bpm) * 100;
  const nota = Math.round(Math.min(100, Math.max(0, 100 * (1 - (longe - IGUAL) / (OUTRA - IGUAL)))));
  const [seu, certo] = [Math.round(comparado), bpm];
  const balanco = (mediana(espacos.map((e) => Math.abs(e - meio))) / meio) * 100;

  const quanto = longe <= IGUAL ? tr('No andamento certo.') : tr('Saiu {0}mais {1}: você puxou a {2} e ela é a {3}.', longe <= 6 ? tr('um pouco ') : '', seu > certo ? tr('rápida') : 'lenta', seu, certo);
  const desiguais = balanco > DESIGUAL ? tr(' As batidas ficaram desiguais: conte em voz alta antes de começar.') : '';
  return { nota, bateu: Math.round(exato), comparado: seu, retorno: quanto + jeito.aviso + desiguais };
}

export const notaDoPuxar = (notas: number[]) => (notas.length ? Math.round(notas.reduce((s, n) => s + n, 0) / notas.length) : 0);

/** O que a rodada mostra. Três de quatro para o mesmo lado já é mania, não acaso. */
export function fraseDoPuxar(puxadas: { comparado: number; bpm: number }[]): string {
  const para = (lado: 1 | -1) => puxadas.filter((p) => ((p.comparado - p.bpm) * lado * 100) / p.bpm > IGUAL).length / Math.max(1, puxadas.length);
  const [rapidas, lentas] = [para(1), para(-1)];
  if (!rapidas && !lentas) return tr('Você puxa e a banda entra tranquila. É isso.');
  if (rapidas >= 0.75) return tr('Quase todas saíram mais rápidas. Respire fundo antes de começar: a pressa costuma vir do nervosismo.');
  if (lentas >= 0.75) return tr('Quase todas saíram mais lentas. Pense na parte mais animada da música antes de começar.');
  return tr('Nem todas saíram no andamento. Antes de puxar, cante uma frase inteira por dentro.');
}

/** Compassos inteiros, com pelo menos cinco batidas, para o andamento entrar na cabeça. */
export const pulsosParaOuvir = (pulsos: number) => pulsos * Math.ceil(5 / pulsos);

export const NIVEIS_PUXAR: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Você ouve o andamento, espera um pouco e puxa.') },
  2: { nome: tr('Normal'), explica: tr('Entre ouvir e puxar toca outra música, como no culto.') },
  3: { nome: tr('Difícil'), explica: tr('Sem ouvir antes: é só com a sua memória.') },
};
