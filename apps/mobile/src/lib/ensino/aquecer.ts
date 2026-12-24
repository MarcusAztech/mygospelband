import { tr } from '@/lib/idioma';
import type { PassoDoAquecimento } from '@mgb/contratos';
import { centsDaNota, nomeNaAula, nomeNota } from './avaliacao';
import type { Roteiro } from './canto';
import type { LeituraDoCanto } from './desenho-do-canto';

/** Regras do aquecimento da voz no app, sem som nem tela. Os tempos são em segundos desde o começo. */

export interface VezDeCantar { de: number; /** De cada nota. */ dura: number; notas: number[] }
export interface RoteiroDoPasso { sons: { nota: number; em: number; dura: number }[]; vezes: VezDeCantar[]; fim: number }

/** Para o som do app sumir e a pessoa puxar o ar. */
const RESPIRO = 0.6;

/** O app toca o desenho, a pessoa repete, e tudo de novo a partir da próxima base. */
export function roteiroDoPasso({ desenho, segundosPorNota: dura, bases }: Pick<PassoDoAquecimento, 'desenho' | 'segundosPorNota' | 'bases'>): RoteiroDoPasso {
  const tamanho = desenho.length * dura;
  const volta = 2 * (tamanho + RESPIRO);
  const notas = bases.map((b) => desenho.map((d) => b + d));
  return {
    sons: notas.flatMap((ns, v) => ns.map((nota, i) => ({ nota, em: v * volta + i * dura, dura }))),
    vezes: notas.map((ns, v) => ({ de: v * volta + tamanho + RESPIRO, dura, notas: ns })),
    fim: bases.length * volta,
  };
}

interface Leitura { t: number; hz: number }

/** Aquecendo, a afinação é um guia: vale chegar perto da nota. */
export const PERTO_CENTS = 60;
/** Quem repete de ouvido entra um pouco antes ou depois. */
const FOLGA_DE_TEMPO = 0.35;
/** Leituras perto da nota para ela valer, cerca de 60 ms. */
const LEITURAS = 3;

/** Quantas notas a pessoa alcançou, em qualquer oitava. */
export function notasCertas(vezes: VezDeCantar[], leituras: Leitura[]): number {
  return vezes.reduce((soma, { de, dura, notas }) => soma + notas.filter((nota, i) => {
    const inicio = de + (i - FOLGA_DE_TEMPO) * dura, ate = de + (i + 1 + FOLGA_DE_TEMPO) * dura;
    return leituras.filter((l) => l.t >= inicio && l.t < ate && Math.abs(centsDaNota(l.hz, nota)) <= PERTO_CENTS).length >= LEITURAS;
  }).length, 0);
}

export interface VoltaCantada { notas: number[]; /** Se alguma nota ficou fora do lugar. */ escapou: boolean; voz: { janelas: Roteiro['janelas']; leituras: LeituraDoCanto[][] } }

/** Um exercício tem notas demais para um desenho só: fica a vez com mais notas fora ou, com todas no lugar, a mais aguda. Nulo no silêncio. */
export function voltaParaMostrar(vezes: VezDeCantar[], leituras: Leitura[]): VoltaCantada | null {
  const voltas = vezes.map((vez) => {
    const janelas = vez.notas.map((_, indice) => ({ indice, de: vez.de + indice * vez.dura, ate: vez.de + (indice + 1) * vez.dura }));
    const daNota = janelas.map(({ indice, de, ate }) => leituras.filter((l) => l.t >= de && l.t < ate).map((l) => ({ t: l.t, cents: centsDaNota(l.hz, vez.notas[indice]!) })));
    return { notas: vez.notas, fora: vez.notas.length - notasCertas([vez], leituras), voz: { janelas, leituras: daNota } };
  }).filter((v) => v.voz.leituras.some((l) => l.length));
  const [escolhida] = voltas.sort((a, b) => b.fora - a.fora || b.notas[0]! - a.notas[0]!);
  return escolhida ? { notas: escolhida.notas, escapou: escolhida.fora > 0, voz: escolhida.voz } : null;
}

/** Se a primeira nota se escreve com bemol, as outras também; senão, vão com sustenido. */
export const nomesDaVolta = (notas: number[]) => notas.map(nomeNota(notas[0]!).endsWith('♭') ? nomeNota : nomeNaAula);

export interface PassoFeito { certas: number; total: number; ouviu: boolean }

/** Parte das notas alcançadas. Nulo se o app não ouviu a pessoa em nenhum exercício; o pulado também entra como nulo. */
export function notaDoAquecimento(feitos: (PassoFeito | null)[]): number | null {
  const ouvidos = feitos.filter((f) => f?.ouviu);
  const total = ouvidos.reduce((s, f) => s + f!.total, 0);
  return total ? Math.round((100 * ouvidos.reduce((s, f) => s + f!.certas, 0)) / total) : null;
}

export function comentarPasso({ certas, total, ouviu }: PassoFeito): string {
  if (!ouviu) return tr('Não ouvi você. Confira o microfone e cante um pouco mais perto.');
  const quantas = tr('{0} de {1} notas no lugar.', certas, total);
  if (certas >= total * 0.8) return tr('{0} A voz já está acordando.', quantas);
  if (certas >= total * 0.5) return tr('{0} Ouça até o fim antes de repetir.', quantas);
  return tr('{0} Sem pressa: cante mais leve e copie o som. Aquecer não é prova.', quantas);
}
