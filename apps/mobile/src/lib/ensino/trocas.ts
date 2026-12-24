import { tr } from '@/lib/idioma';
import { META_DE_TROCAS, type ParDeAcordes, type TrocasFeitas } from '@mgb/contratos';
import { AFINACAO_VIOLAO } from '../musicas/acorde';
import { notasDaForma } from './avaliacao';

/** Conta as trocas entre dois acordes: um acerto pede sempre o outro. */
export function criarContador({ de, para }: Pick<ParDeAcordes, 'de' | 'para'>) {
  const lados = [de, para] as const;
  let acertos = 0;
  const agora = () => lados[(acertos % 2) as 0 | 1];
  const depois = () => lados[((acertos + 1) % 2) as 0 | 1];
  return {
    agora,
    depois,
    notas: () => notasDaForma(AFINACAO_VIOLAO, agora().casas),
    acertou: () => { acertos++; },
    /** O primeiro acorde é o ponto de partida, não uma troca. */
    trocas: () => Math.max(0, acertos - 1),
    /** Bater de novo no acorde que já valeu é comum e não merece aviso. */
    estranho: (nome: string) => nome !== de.nome && nome !== para.nome,
  };
}

const trocas = (n: number) => `${n} ${n === 1 ? 'troca' : 'trocas'}`;

export const fraseDoPar = ({ musica, recorde }: Pick<ParDeAcordes, 'musica' | 'recorde'>) =>
  `${musica ?? tr('Par comum')} · ${recorde === null ? tr('ainda não fez') : `recorde: ${trocas(recorde)}`}`;

/** `vezesAntes`: quantas vezes a pessoa já tinha feito este par. */
export function fraseDoResultado(feitas: number, { recorde, bateuRecorde }: Pick<TrocasFeitas, 'recorde' | 'bateuRecorde'>, vezesAntes: number): string {
  if (!vezesAntes) return tr('Esse é o seu ponto de partida. Volte amanhã e tente passar dele.');
  const falta = META_DE_TROCAS - feitas;
  if (bateuRecorde) return falta > 0 ? tr('Recorde novo! {0} para a meta de {1}.', falta === 1 ? tr('Falta 1') : tr('Faltam {0}', falta), META_DE_TROCAS) : tr('Recorde novo, e a meta de {0} ficou para trás!', META_DE_TROCAS);
  return tr('Seu recorde é {0}. Troque sem apertar demais: a velocidade vem da mão solta.', recorde);
}
