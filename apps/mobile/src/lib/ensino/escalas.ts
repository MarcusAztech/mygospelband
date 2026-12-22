import type { EscalaDoTom, Exercicio, LugarDaEscala } from '@mgb/contratos';
import { nomeNota } from './avaliacao';

/** O caminho de um lugar como exercício das aulas, para o app ouvir e corrigir. */
export function exercicioDaEscala({ afinacao }: Pick<EscalaDoTom, 'afinacao'>, { caminho, notas }: LugarDaEscala): Extract<Exercicio, { tipo: 'cordas' | 'notas' }> {
  const comum = { id: 'escala', instrucao: 'Suba e desça a escala, uma nota por vez.' };
  return afinacao ? { ...comum, tipo: 'cordas', afinacao, notas: caminho } : { ...comum, tipo: 'notas', notas };
}

export const nomeDoLugar = ({ casas }: Pick<LugarDaEscala, 'casas'>) => (casas[0] === 0 ? 'Perto da pestana' : `Casas ${casas[0]} a ${casas.at(-1)}`);

/** Cada nota com o nome que tem na escala: em Mi maior é Sol#, e não Lá♭. */
export function nomeNaEscala({ notas }: Pick<EscalaDoTom, 'notas'>): (nota: number) => string {
  const nomes = new Map(notas.map((n) => [n.classe, n.nome]));
  return (nota) => nomes.get(nota % 12) ?? nomeNota(nota);
}

const PASSO = 0.4;
/** Uma nota depois da outra; a última soa mais. */
export const sonsDaEscala = (notas: number[]) => notas.map((nota, i) => ({ nota, em: Math.round(i * PASSO * 10) / 10, dura: i === notas.length - 1 ? PASSO * 3 : PASSO }))
  .map((s) => ({ ...s, dura: Math.round(s.dura * 10) / 10 }));
