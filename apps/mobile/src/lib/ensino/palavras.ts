import { tr } from '@/lib/idioma';
import type { NivelOuvido, PerguntaDePalavra } from '@mgb/contratos';

/** Contas do treino de palavras de músico, sem tela. */

export const palavrasQueEscaparam = (perguntas: PerguntaDePalavra[], respostas: number[]) =>
  perguntas.flatMap((p, i) => (respostas[i] === p.certa ? [] : [{ id: p.termoId, nome: p.opcoes[p.certa]!.rotulo }]));

export const NIVEIS_PALAVRAS: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Três opções bem diferentes.') },
  2: { nome: tr('Normal'), explica: tr('Quatro opções do mesmo assunto.') },
  3: { nome: tr('Difícil'), explica: tr('Quatro opções, com as palavras que mais se confundem.') },
};
