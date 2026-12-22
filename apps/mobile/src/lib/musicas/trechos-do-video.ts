import type { LinkMusica, ParteMapa } from '@mgb/contratos';
import { idDoVideo } from './ouvir-tudo';

const MAXIMO_SEGUNDOS = 7200;

/** Abre o vídeo da versão já na parte que o músico quer treinar. Sem baixar nada. */

/** O vídeo a que os momentos do mapa se referem: o primeiro link do YouTube da versão. */
export function videoDaVersao(links: Pick<LinkMusica, 'url'>[]): string | null {
  for (const l of links) {
    const id = idDoVideo(l.url);
    if (id) return id;
  }
  return null;
}

export const videoDosLinks = (urls: string[]): string | null => videoDaVersao(urls.map((url) => ({ url })));

export const linkDoTrecho = (video: string, segundos: number): string => `https://www.youtube.com/watch?v=${video}&t=${segundos}s`;

/** "1:23" ou "1:02:03" → segundos. Vazio → nulo. Escrito errado → undefined. */
export function lerMomento(t: string): number | null | undefined {
  if (!t.trim()) return null;
  const m = /^(?:(\d):)?(\d{1,2}):([0-5]\d)$/.exec(t.trim());
  if (!m || (m[1] && Number(m[2]) > 59)) return undefined;
  const s = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return s <= MAXIMO_SEGUNDOS ? s : undefined;
}

export function momentoTexto(s: number): string {
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const min = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${doisDigitos(min)}` : min}:${doisDigitos(s % 60)}`;
}

/** O mesmo mapa para outra gravação: os momentos são do vídeo antigo e não servem. */
export const semMomentos = (mapa: ParteMapa[]): ParteMapa[] => mapa.map(({ noVideo: _n, ...p }) => p);

/** Trocou o vídeo da versão: os momentos marcados eram do outro e saem do mapa. */
export const mapaComLinks = (mapa: ParteMapa[], antes: string[], depois: string[]): ParteMapa[] =>
  videoDosLinks(antes) === videoDosLinks(depois) ? mapa : semMomentos(mapa);

export const marcarParte = (p: ParteMapa, segundos: number): ParteMapa => ({ ...p, noVideo: Math.min(MAXIMO_SEGUNDOS, segundos) });

/** Marca a parte `n`. As de depois que ficariam antes dela no tempo eram de outra marcação e saem. */
export const marcarNoMapa = (mapa: ParteMapa[], n: number, segundos: number): ParteMapa[] =>
  mapa.map((p, k) => (k === n ? marcarParte(p, segundos) : k > n && p.noVideo !== undefined && p.noVideo <= segundos ? semMomentos([p])[0]! : p));
