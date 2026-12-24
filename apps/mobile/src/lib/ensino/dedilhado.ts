import { tr } from '@/lib/idioma';
import type { DedoDaMaoDireita, DesenhoDeDedilhado, Exercicio, SequenciaDeDedilhado } from '@mgb/contratos';
import { AFINACAO_VIOLAO, lerAcorde } from '../musicas/acorde';
import { noBraco, type Quadro } from './aula-no-instrumento';
import { nomeNota, notaDaCorda } from './avaliacao';
import { NOME_DO_DEDO as DEDO } from './em-3d/dedilha';
import { sonsDaEscala } from './escalas';

type Acordes = SequenciaDeDedilhado['acordes'];

/** Dedos por extenso, para quem ainda não conhece P, I, M e A. */
export const falarDesenho = (dedos: DedoDaMaoDireita[]) => dedos.map((d) => DEDO[d]).join(', ');

/** Uma volta do desenho em cada acorde, para o app ouvir e corrigir como nas aulas. */
export function exercicioDoDedilhado({ dedos }: Pick<DesenhoDeDedilhado, 'dedos'>, acordes: Acordes): Extract<Exercicio, { tipo: 'cordas' }> {
  return {
    id: 'dedilhado', tipo: 'cordas', afinacao: AFINACAO_VIOLAO,
    instrucao: tr('{0}: uma volta do desenho em cada acorde, sem pressa.', acordes.map((a) => a.nome).join(', ')),
    notas: acordes.flatMap(({ nome, casas }) => {
      const grave = 6 - casas.findIndex((c) => c !== null);
      const corda = { P: grave, I: 3, M: 2, A: 1 };
      return dedos.map((d) => ({ corda: corda[d], casa: casas[6 - corda[d]]!, legenda: `${nome}, ${DEDO[d]}` }));
    }),
  };
}

const VOLUME = 0.3;

/** O dedilhado como quadro, para ouvir com o desenho acompanhando. */
export function quadroDoDedilhado(desenho: Pick<DesenhoDeDedilhado, 'dedos'>, acordes: Acordes): Quadro {
  const { afinacao, notas } = exercicioDoDedilhado(desenho, acordes);
  return noBraco('O dedilhado', afinacao, notas, sonsDaEscala(notas.map((n) => notaDaCorda(afinacao, n.corda, n.casa))).map((s) => ({ ...s, volume: VOLUME })));
}

/** Na nota de número `vez`: o acorde que a mão segura, a corda que soa e o dedo que a toca. */
export function notaDaVez(desenho: Pick<DesenhoDeDedilhado, 'dedos'>, acordes: Acordes, vez: number) {
  const { corda, casa } = exercicioDoDedilhado(desenho, acordes).notas[vez]!;
  const { dedos } = desenho;
  const acorde = acordes[Math.floor(vez / dedos.length)]!;
  const dedo = dedos[vez % dedos.length]!;
  return { acorde, dedo, onde: { corda, casa }, frase: tr('{0}: {1} na {2}ª corda', acorde.nome, DEDO[dedo], corda) };
}

/** Cada nota com o nome que tem no acorde: em E é Sol#, e não Lá♭. */
export function nomeNosAcordes(acordes: Pick<Acordes[number], 'nome'>[]): (nota: number) => string {
  const nomes: Record<number, string> = Object.assign({}, ...acordes.map((a) => lerAcorde(a.nome)?.nomes));
  return (nota) => nomes[nota % 12] ?? nomeNota(nota);
}
