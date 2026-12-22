import type { PassoDoAquecimento } from '@mgb/contratos';
import { centsDaNota } from './avaliacao';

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

/** Aquecendo, a afinação é um guia: vale chegar perto da nota. */
const PERTO_CENTS = 60;
/** Quem repete de ouvido entra um pouco antes ou depois. */
const FOLGA_DE_TEMPO = 0.35;
/** Leituras perto da nota para ela valer, cerca de 60 ms. */
const LEITURAS = 3;

/** Quantas notas a pessoa alcançou, em qualquer oitava. */
export function notasCertas(vezes: VezDeCantar[], leituras: { t: number; hz: number }[]): number {
  return vezes.reduce((soma, { de, dura, notas }) => soma + notas.filter((nota, i) => {
    const inicio = de + (i - FOLGA_DE_TEMPO) * dura, ate = de + (i + 1 + FOLGA_DE_TEMPO) * dura;
    return leituras.filter((l) => l.t >= inicio && l.t < ate && Math.abs(centsDaNota(l.hz, nota)) <= PERTO_CENTS).length >= LEITURAS;
  }).length, 0);
}

export interface PassoFeito { certas: number; total: number; ouviu: boolean }

/** Parte das notas alcançadas. Nulo se o app não ouviu a pessoa em nenhum exercício; o pulado também entra como nulo. */
export function notaDoAquecimento(feitos: (PassoFeito | null)[]): number | null {
  const ouvidos = feitos.filter((f) => f?.ouviu);
  const total = ouvidos.reduce((s, f) => s + f!.total, 0);
  return total ? Math.round((100 * ouvidos.reduce((s, f) => s + f!.certas, 0)) / total) : null;
}

export function comentarPasso({ certas, total, ouviu }: PassoFeito): string {
  if (!ouviu) return 'Não ouvi você. Confira o microfone e cante um pouco mais perto.';
  const quantas = `${certas} de ${total} notas no lugar.`;
  if (certas >= total * 0.8) return `${quantas} A voz já está acordando.`;
  if (certas >= total * 0.5) return `${quantas} Ouça até o fim antes de repetir.`;
  return `${quantas} Sem pressa: cante mais leve e copie o som. Aquecer não é prova.`;
}
