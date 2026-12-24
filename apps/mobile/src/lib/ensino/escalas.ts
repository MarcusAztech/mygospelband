import { tr } from '@/lib/idioma';
import type { EscalaDoTom, Exercicio, LugarDaEscala } from '@mgb/contratos';
import type { Quadro } from './aula-no-instrumento';
import { nomeNota } from './avaliacao';
import { dedosDaMao } from './dedo-da-nota';
import { dedosDaEscala } from './dedos';
import { NUMERO_NA_TECLA } from './dedos-do-acorde';

/** O caminho de um lugar como exercício das aulas, para o app ouvir e corrigir. */
export function exercicioDaEscala({ afinacao }: Pick<EscalaDoTom, 'afinacao'>, { caminho, notas }: LugarDaEscala): Extract<Exercicio, { tipo: 'cordas' | 'notas' }> {
  const comum = { id: 'escala', instrucao: tr('Suba e desça a escala, uma nota por vez.') };
  return afinacao ? { ...comum, tipo: 'cordas', afinacao, notas: caminho } : { ...comum, tipo: 'notas', notas };
}

export const nomeDoLugar = ({ casas }: Pick<LugarDaEscala, 'casas'>) => (casas[0] === 0 ? tr('Perto da pestana') : tr('Casas {0} a {1}', casas[0], casas.at(-1)));

/** Cada nota com o nome que tem na escala: em Mi maior é Sol#, e não Lá♭. */
export function nomeNaEscala({ notas }: Pick<EscalaDoTom, 'notas'>): (nota: number) => string {
  const nomes = new Map(notas.map((n) => [n.classe, n.nome]));
  return (nota) => nomes.get(nota % 12) ?? nomeNota(nota);
}

const PASSO = 0.4;
/** Uma nota depois da outra; a última soa mais. */
export const sonsDaEscala = (notas: number[]) => notas.map((nota, i) => ({ nota, em: Math.round(i * PASSO * 10) / 10, dura: i === notas.length - 1 ? PASSO * 3 : PASSO }))
  .map((s) => ({ ...s, dura: Math.round(s.dura * 10) / 10 }));

const NOTAS_COM_A_OITAVA = 8;
const VOLUME = 0.3;

/** O lugar da escala como quadro: o que desenhar, o que soar e que dedo usar. O som é o do caminho, subindo e descendo. */
export function quadroDaEscala({ afinacao, tom, notas: daEscala }: Pick<EscalaDoTom, 'afinacao' | 'tom' | 'notas'>, { posicoes, caminho, notas }: LugarDaEscala): Quadro {
  const comum = { rotulo: 'A escala', sons: sonsDaEscala(notas).map((s) => ({ ...s, volume: VOLUME })) };
  if (afinacao) {
    const dedos = dedosDaMao(caminho);
    // A mão não sai do lugar: a casa diz o dedo em qualquer corda.
    const daCasa = new Map(caminho.map(({ casa }, i) => [casa, dedos?.[i]]));
    return {
      ...comum, desenho: { tipo: 'braco', afinacao, posicoes }, onde: caminho,
      ...(dedos && { dedosNoBraco: posicoes.flatMap((p) => { const dedo = daCasa.get(p.casa); return dedo ? [{ ...p, dedo }] : []; }) }),
    };
  }
  const subindo = [...new Set(notas)].sort((a, b) => a - b);
  const { direita } = dedosDaEscala(daEscala[0]!.classe, tom.endsWith('m'));
  return {
    ...comum, desenho: { tipo: 'teclas', notas: subindo },
    ...(subindo.length === NOTAS_COM_A_OITAVA && { maos: { mao: 'direita' as const, dedos: Object.fromEntries(subindo.map((n, i) => [n, direita[i]!])), explica: tr('Com a mão direita. {0}', NUMERO_NA_TECLA) } }),
  };
}
