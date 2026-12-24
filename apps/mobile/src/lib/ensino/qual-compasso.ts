import { tr } from '@/lib/idioma';
import type { NivelOuvido, PecaBateria, PerguntaCompasso } from '@mgb/contratos';

/** Contas do treino de dizer o compasso, sem som nem tela. */

const GRAVE = 55;

/** Quando cada som toca, em segundos desde o começo do trecho. */
export function trechoEmSons({ sons }: PerguntaCompasso['opcoes'][number], msPorPasso: number) {
  const segundos = (passos: number) => (passos * msPorPasso) / 1000;
  return {
    notas: sons.flatMap((s) => s.notas.map((nota) => ({ nota, em: segundos(s.passo), dura: segundos(s.dura), volume: nota < GRAVE ? 0.22 : 0.08 }))),
    pecas: sons.flatMap((s) => s.pecas.map((peca): { peca: PecaBateria; em: number; volume: number } => ({ peca, em: segundos(s.passo), volume: peca === 'chimbal' ? 0.4 : 1 }))),
  };
}

export const NIVEIS_COMPASSO: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Três compassos, com a bateria marcando cada tempo.') },
  2: { nome: tr('Normal'), explica: tr('Os mesmos três, com levadas mais cheias ou só o acorde dedilhado.') },
  3: { nome: tr('Difícil'), explica: tr('Entram o 5/4 e o 7/8, mais raros.') },
};
