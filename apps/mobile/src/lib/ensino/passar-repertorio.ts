import { tr } from '@/lib/idioma';
import type { Preparo } from '@mgb/contratos';

/** Contas de passar o repertório do culto em sequência, sem React, para poder testar. */

/** `nota` nula é música pulada. `parou`: não foi até o fim, então a nota não se compara com a das outras. */
export type MusicaPassada = { musicaId: string; titulo: string; nota: number | null; parou: boolean };

/** Abaixo disto a música ainda pede treino. É a mesma régua de "pode ir para o culto" da música inteira. */
const FIRME = 90;

export function resumoDaPassada(musicas: MusicaPassada[]): { media: number | null; treinar: MusicaPassada | null; frase: string } {
  const passadas = musicas.flatMap((m) => (m.nota !== null && !m.parou ? [{ ...m, nota: m.nota }] : []));
  const media = passadas.length ? Math.round(passadas.reduce((s, m) => s + m.nota, 0) / passadas.length) : null;
  const parada = musicas.find((m) => m.parou);
  if (parada) return { media, treinar: parada, frase: tr('Você parou no meio de “{0}”. Comece por ela.', parada.titulo) };
  const puladas = musicas.filter((m) => m.nota === null);
  if (puladas[0] && media === null) return { media, treinar: puladas[0], frase: tr('Você pulou todas. Comece por “{0}”.', puladas[0].titulo) };
  const [fraca] = [...passadas].sort((a, b) => a.nota - b.nota);
  if (fraca && fraca.nota < FIRME) return { media, treinar: fraca, frase: tr('A que mais precisa de você é “{0}”. Treine essa e passe tudo de novo.', fraca.titulo) };
  if (puladas[0]) return { media, treinar: puladas[0], frase: tr('O que você passou está firme. {0}.', puladas.length === 1 ? tr('Falta “{0}”', puladas[0].titulo) : tr('Faltam {0} músicas', puladas.length)) };
  return { media, treinar: null, frase: tr('Repertório na mão, do começo ao fim. Pode ir para o culto.') };
}

export type PreparoNovo = { musicaId: string; titulo: string; estado: 'pronta' | 'treinando' };

/** O que a passada mudaria no preparo da pessoa. Nunca rebaixa uma marca dela; música que não está em `atuais` fica de fora. */
export function preparoDaPassada(musicas: MusicaPassada[], atuais: Pick<Preparo, 'musicaId' | 'estado'>[]): PreparoNovo[] {
  return atuais.flatMap(({ musicaId, estado: antes }): PreparoNovo[] => {
    // A mesma música pode entrar duas vezes no culto: vale a pior vez.
    const vezes = musicas.filter((m) => m.musicaId === musicaId && m.nota !== null);
    if (!vezes[0]) return [];
    const estado = vezes.every((m) => !m.parou && m.nota! >= FIRME) ? 'pronta' : 'treinando';
    const muda = estado === 'pronta' ? antes !== 'pronta' : antes === 'nao_comecei';
    return muda ? [{ musicaId, titulo: vezes[0].titulo, estado }] : [];
  });
}

export const fraseDoPreparo = (novos: PreparoNovo[]) => ([['pronta', tr('Pronta')], ['treinando', tr('Treinando')]] as const).flatMap(([estado, rotulo]) => {
  const dele = novos.filter((n) => n.estado === estado).map((n) => n.titulo);
  return dele.length ? [`${rotulo}: ${dele.join(', ')}.`] : [];
}).join(' ');
