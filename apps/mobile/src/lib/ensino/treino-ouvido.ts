import type { NivelOuvido, PerguntaOuvido } from '@mgb/contratos';

/** Regras do treino de ouvido no app, sem som nem tela. */

export interface Som { notas: number[]; em: number; dura: number }

const TONICA = 1.2, PAUSA = 0.3, PASSO = 1, FIM = 1.8;

/** Quando cada acorde da pergunta toca, em segundos. O último soa mais. */
export function partitura(p: PerguntaOuvido, opcao: number): Som[] {
  const inicio = p.tonica ? TONICA + PAUSA : 0;
  const { acordes } = p.opcoes[opcao]!;
  return [
    ...(p.tonica ? [{ notas: p.tonica, em: 0, dura: TONICA }] : []),
    ...acordes.map((notas, i) => ({ notas, em: inicio + i * PASSO, dura: i === acordes.length - 1 ? FIM : PASSO })),
  ];
}

export const notaDaRodada = (perguntas: PerguntaOuvido[], respostas: number[]) =>
  Math.round((perguntas.filter((p, i) => respostas[i] === p.certa).length / Math.max(1, perguntas.length)) * 100);

const ROTULOS: Record<PerguntaOuvido['tipo'], string> = { modo: 'Maior ou menor', acorde: 'Reconhecer o acorde', sequencia: 'Reconhecer o caminho' };

/** Acertos em cada tipo de pergunta. */
export function paraRevisar(perguntas: PerguntaOuvido[], respostas: number[]) {
  return [...new Set(perguntas.map((p) => p.tipo))].map((tipo) => {
    const dele = perguntas.flatMap((p, i) => (p.tipo === tipo ? [respostas[i] === p.certa] : []));
    return { rotulo: ROTULOS[tipo], certas: dele.filter(Boolean).length, total: dele.length };
  });
}

export function sinalDaOpcao(p: PerguntaOuvido, resposta: number | null, opcao: number): 'certa' | 'errada' | null {
  if (resposta === null) return null;
  return opcao === p.certa ? 'certa' : opcao === resposta ? 'errada' : null;
}

export const NIVEIS_OUVIDO: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: 'Fácil', explica: 'Maior ou menor, e um de dois acordes.' },
  2: { nome: 'Normal', explica: 'Quatro acordes para escolher e dois caminhos.' },
  3: { nome: 'Difícil', explica: 'Mais caminhos, opções parecidas e acorde sem a nota de baixo.' },
};
