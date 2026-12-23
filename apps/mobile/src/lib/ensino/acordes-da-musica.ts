import { compassoDaBatida, type Exercicio, type InstrumentoEnsino, pulsosDoCompasso } from '@mgb/contratos';
import type { Href } from 'expo-router';
import { lerAcorde } from '../musicas/acorde';
import { duracaoProvavel } from './banda';
import { TEMPOS } from './improviso';
import { MAXIMO_DE_ACORDES } from './sequencia';
import { nomeDaParte } from './trecho';

/** Os acordes de cada parte de uma música do culto, prontos para as ferramentas que recebem uma sequência. */

export type MusicaInteira = Extract<Exercicio, { tipo: 'musica' | 'musica-canto' }>;
export interface AcordesDaParte { partes: string[]; acordes: string[]; /** Na música, os acordes trocam mais de uma vez por compasso. */ apertou: boolean }

/** A cifra não diz quando o acorde troca: vale a mesma suposição da banda de apoio. */
export function acordesPorParte(musica: MusicaInteira): AcordesDaParte[] {
  const compasso = compassoDaBatida(musica.compasso);
  if (!compasso) return [];
  const juntas = new Map<string, AcordesDaParte>();
  for (const { nome, compassos, acordes } of musica.partes) {
    const lidos = (acordes ?? []).filter(lerAcorde);
    if (!lidos.length) continue;
    const cada = duracaoProvavel(acordes!.length, compassos, musica.compasso) * (pulsosDoCompasso(musica.compasso) / TEMPOS[compasso]);
    const seguidos = lidos.flatMap((a) => Array<string>(Math.max(1, Math.round(cada))).fill(a)).slice(0, MAXIMO_DE_ACORDES);
    const chave = seguidos.join(' ');
    const parte = nomeDaParte(nome);
    const ja = juntas.get(chave);
    if (!ja) juntas.set(chave, { partes: [parte], acordes: seguidos, apertou: cada < 1 });
    else if (!ja.partes.includes(parte)) ja.partes.push(parte);
  }
  return [...juntas.values()];
}

interface Ferramenta { titulo: string; explica: string; pathname: '/linha-de-baixo' | '/acompanhar-no-teclado' | '/vozes-de-apoio' | '/guitarra-nos-acordes' | '/acordes'; extra?: Record<string, string> }
const COM_A_BANDA: Ferramenta = { titulo: 'Tocar cada parte com a banda', explica: 'A banda toca sem os acordes: essa parte é sua.', pathname: '/acordes', extra: { modo: 'tocar', fora: 'acordes' } };
const POR_INSTRUMENTO: Record<InstrumentoEnsino, Ferramenta | null> = {
  baixo: { titulo: 'Linha de baixo de cada parte', explica: 'Veja em tablatura o que o baixo pode tocar.', pathname: '/linha-de-baixo' },
  teclado: { titulo: 'As duas mãos em cada parte', explica: 'Veja o que cada mão faz e toque com a banda.', pathname: '/acompanhar-no-teclado' },
  voz: { titulo: 'Vozes de apoio de cada parte', explica: 'Veja três vozes para cantar junto e escolha a sua.', pathname: '/vozes-de-apoio' },
  guitarra: { titulo: 'A guitarra em cada parte', explica: 'Veja acordes pequenos ou power chords e toque com a banda.', pathname: '/guitarra-nos-acordes' },
  violao: COM_A_BANDA, bateria: null,
};

export function ferramentaDoInstrumento(instrumento: InstrumentoEnsino) {
  const f = POR_INSTRUMENTO[instrumento];
  return f && {
    titulo: f.titulo, explica: f.explica,
    rota: (acordes: string[], { bpm, compasso }: Pick<MusicaInteira, 'bpm' | 'compasso'>): Href => ({ pathname: f.pathname, params: { ...f.extra, acordes: acordes.join(' '), bpm: String(bpm), compasso: compassoDaBatida(compasso)! } }),
  };
}
