import { tr } from '@/lib/idioma';
import { compassoDaBatida, type Exercicio, type InstrumentoEnsino, pulsosDoCompasso } from '@mgb/contratos';
import type { Href } from 'expo-router';
import { lerAcorde } from '../musicas/acorde';
import { escreverCompassos, porCompassos } from './compassos-escritos';
import { duracaoProvavel } from './banda';
import { TEMPOS } from './improviso';
import { MAXIMO_DE_ACORDES } from './sequencia';
import { juntar } from '../prontidao-dados';
import { nomeDaParte } from './trecho';

/** Os acordes de cada parte de uma música do culto, prontos para as ferramentas que recebem uma sequência. */

export type MusicaInteira = Extract<Exercicio, { tipo: 'musica' | 'musica-canto' }>;
export interface AcordesDaParte { partes: string[]; /** Um texto por compasso; "G_D" divide o compasso. */ acordes: string[] }

/** A cifra não diz quando o acorde troca: vale a mesma suposição da banda de apoio. */
export function acordesPorParte(musica: MusicaInteira): AcordesDaParte[] {
  const compasso = compassoDaBatida(musica.compasso);
  if (!compasso) return [];
  const juntas = new Map<string, AcordesDaParte>();
  for (const { nome, compassos, acordes } of musica.partes) {
    const lidos = (acordes ?? []).filter(lerAcorde);
    if (!lidos.length) continue;
    const cada = duracaoProvavel(acordes!.length, compassos, musica.compasso) * (pulsosDoCompasso(musica.compasso) / TEMPOS[compasso]);
    const seguidos = porCompassos(lidos, cada, Math.min(MAXIMO_DE_ACORDES, Math.ceil(lidos.length * cada)));
    const chave = seguidos.join(' ');
    const parte = nomeDaParte(nome);
    const ja = juntas.get(chave);
    if (!ja) juntas.set(chave, { partes: [parte], acordes: seguidos });
    else if (!ja.partes.includes(parte)) ja.partes.push(parte);
  }
  return [...juntas.values()];
}

export interface ParteEscrita { nome: string; /** Como a pessoa escreveria no campo. */ acordes: string }

/** As partes para levar no endereço de outra tela. Nada quando a cifra não ajuda. */
export function partesNoEndereco(musica: MusicaInteira): string | undefined {
  const partes = acordesPorParte(musica).map(({ partes: nomes, acordes }): ParteEscrita => ({ nome: juntar(nomes), acordes: escreverCompassos(acordes) }));
  return partes.length ? JSON.stringify(partes) : undefined;
}

/** O endereço pode vir cortado ou mexido: o que não serve fica de fora. */
export function lerPartes(texto: string | undefined): ParteEscrita[] {
  try {
    const lido: unknown = JSON.parse(texto || '[]');
    return Array.isArray(lido) ? lido.filter((p): p is ParteEscrita => typeof p?.nome === 'string' && typeof p?.acordes === 'string') : [];
  } catch { return []; }
}

interface Ferramenta { titulo: string; explica: string; pathname: '/linha-de-baixo' | '/acompanhar-no-teclado' | '/vozes-de-apoio' | '/guitarra-nos-acordes' | '/violao-nos-acordes' }
const POR_INSTRUMENTO: Record<InstrumentoEnsino, Ferramenta | null> = {
  baixo: { titulo: tr('Linha de baixo de cada parte'), explica: tr('Veja em tablatura o que o baixo pode tocar.'), pathname: '/linha-de-baixo' },
  teclado: { titulo: tr('As duas mãos em cada parte'), explica: tr('Veja o que cada mão faz e toque com a banda.'), pathname: '/acompanhar-no-teclado' },
  voz: { titulo: tr('Vozes de apoio de cada parte'), explica: tr('Veja três vozes para cantar junto e escolha a sua.'), pathname: '/vozes-de-apoio' },
  guitarra: { titulo: tr('A guitarra em cada parte'), explica: tr('Veja acordes pequenos ou power chords e toque com a banda.'), pathname: '/guitarra-nos-acordes' },
  violao: { titulo: tr('O violão em cada parte'), explica: tr('Veja a forma de cada acorde e toque a batida ou o dedilhado com a banda.'), pathname: '/violao-nos-acordes' },
  bateria: null,
};

export function ferramentaDoInstrumento(instrumento: InstrumentoEnsino) {
  const f = POR_INSTRUMENTO[instrumento];
  return f && {
    titulo: f.titulo, explica: f.explica,
    rota: (acordes: string[], { bpm, compasso }: Pick<MusicaInteira, 'bpm' | 'compasso'>): Href => ({ pathname: f.pathname, params: { acordes: escreverCompassos(acordes), bpm: String(bpm), compasso: compassoDaBatida(compasso)! } }),
  };
}
