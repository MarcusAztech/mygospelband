import { tr } from '@/lib/idioma';
import type { NivelOuvido, PerguntaIntervalo, PerguntaOuvido } from '@mgb/contratos';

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

/** O que a nota e os sinais precisam saber, em qualquer pergunta de ouvido. */
type ComCerta = Pick<PerguntaOuvido, 'certa'>;

export const notaDaRodada = (perguntas: ComCerta[], respostas: number[]) =>
  Math.round((perguntas.filter((p, i) => respostas[i] === p.certa).length / Math.max(1, perguntas.length)) * 100);

const ROTULOS: Record<PerguntaOuvido['tipo'], string> = { modo: tr('Maior ou menor'), acorde: tr('Reconhecer o acorde'), sequencia: tr('Reconhecer o caminho') };

/** Acertos em cada tipo de pergunta. */
export function paraRevisar(perguntas: PerguntaOuvido[], respostas: number[]) {
  return [...new Set(perguntas.map((p) => p.tipo))].map((tipo) => {
    const dele = perguntas.flatMap((p, i) => (p.tipo === tipo ? [respostas[i] === p.certa] : []));
    return { rotulo: ROTULOS[tipo], certas: dele.filter(Boolean).length, total: dele.length };
  });
}

export function sinalDaOpcao(p: ComCerta, resposta: number | null, opcao: number): 'certa' | 'errada' | null {
  if (resposta === null) return null;
  return opcao === p.certa ? 'certa' : opcao === resposta ? 'errada' : null;
}

/** As duas notas da opção: uma depois da outra ou juntas. */
export function distanciaEmSons({ base, sentido, opcoes }: Pick<PerguntaIntervalo, 'base' | 'sentido' | 'opcoes'>, opcao: number): Som[] {
  const outra = base + (sentido === 'desce' ? -1 : 1) * opcoes[opcao]!.semitons;
  if (sentido === 'juntas') return [{ notas: [base, outra], em: 0, dura: FIM }];
  return [{ notas: [base], em: 0, dura: PASSO }, { notas: [outra], em: PASSO, dura: FIM }];
}

export const PERGUNTA_DO_SENTIDO: Record<PerguntaIntervalo['sentido'], string> = {
  sobe: tr('Quanto a segunda nota subiu?'), desce: tr('Quanto a segunda nota desceu?'), juntas: tr('Qual a distância entre as duas notas?'),
};

export const NIVEIS_INTERVALOS: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Quatro distâncias bem diferentes, sempre subindo.') },
  2: { nome: tr('Normal'), explica: tr('Sete distâncias, subindo e descendo.') },
  3: { nome: tr('Difícil'), explica: tr('As doze distâncias, subindo, descendo e com as duas notas juntas.') },
};

export const NIVEIS_OUVIDO: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Maior ou menor, e um de dois acordes.') },
  2: { nome: tr('Normal'), explica: tr('Quatro acordes para escolher e dois caminhos.') },
  3: { nome: tr('Difícil'), explica: tr('Mais caminhos, opções parecidas e acorde sem a nota de baixo.') },
};
