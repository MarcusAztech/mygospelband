import type { DedoDaMaoDireita, DesenhoDeDedilhado, Exercicio, SequenciaDeDedilhado } from '@mgb/contratos';
import { AFINACAO_VIOLAO, lerAcorde } from '../musicas/acorde';
import { nomeNota } from './avaliacao';

type Acordes = SequenciaDeDedilhado['acordes'];

const DEDO: Record<DedoDaMaoDireita, string> = { P: 'polegar', I: 'indicador', M: 'médio', A: 'anelar' };

/** Dedos por extenso, para quem ainda não conhece P, I, M e A. */
export const falarDesenho = (dedos: DedoDaMaoDireita[]) => dedos.map((d) => DEDO[d]).join(', ');

/** Uma volta do desenho em cada acorde, para o app ouvir e corrigir como nas aulas. */
export function exercicioDoDedilhado({ dedos }: Pick<DesenhoDeDedilhado, 'dedos'>, acordes: Acordes): Extract<Exercicio, { tipo: 'cordas' }> {
  return {
    id: 'dedilhado', tipo: 'cordas', afinacao: AFINACAO_VIOLAO,
    instrucao: `${acordes.map((a) => a.nome).join(', ')}: uma volta do desenho em cada acorde, sem pressa.`,
    notas: acordes.flatMap(({ nome, casas }) => {
      const grave = 6 - casas.findIndex((c) => c !== null);
      const corda = { P: grave, I: 3, M: 2, A: 1 };
      return dedos.map((d) => ({ corda: corda[d], casa: casas[6 - corda[d]]!, legenda: `${nome}, ${DEDO[d]}` }));
    }),
  };
}

/** Cada nota com o nome que tem no acorde: em E é Sol#, e não Lá♭. */
export function nomeNosAcordes(acordes: Pick<Acordes[number], 'nome'>[]): (nota: number) => string {
  const nomes: Record<number, string> = Object.assign({}, ...acordes.map((a) => lerAcorde(a.nome)?.nomes));
  return (nota) => nomes[nota % 12] ?? nomeNota(nota);
}
