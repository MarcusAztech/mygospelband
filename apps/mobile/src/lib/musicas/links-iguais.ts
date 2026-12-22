import type { Musica } from '@mgb/contratos';
import { daIgrejaPrimeiro } from './dados';
import { idDoVideo } from './ouvir-tudo';

/** O mesmo vídeo, faixa ou cifra tem endereços diferentes: "?si=…", "intl-pt", "www". Nulo se o app não sabe comparar. */
export function chaveDoLink(url: string): string | null {
  const video = idDoVideo(url);
  if (video) return `yt:${video}`;
  const m = /^https:\/\/(?:www\.)?(open\.spotify\.com|cifraclub\.com(?:\.br)?)\/([^?#]+)/i.exec(url);
  if (!m) return null;
  const partes = m[2]!.split('/').filter((p) => p && !p.startsWith('intl-'));
  return partes.length >= 2 ? `${m[1]!.toLowerCase().split('.')[0] === 'open' ? 'spotify' : 'cifra'}:${partes[0]}/${partes[1]}` : null;
}

/** Procura a música e a versão da igreja pelo link. */
export function porLink(musicas: Musica[]) {
  const mapa = new Map<string, { musica: Musica; versaoId: string }>();
  for (const musica of daIgrejaPrimeiro(musicas)) {
    for (const v of musica.versoes) for (const l of v.links) {
      const k = chaveDoLink(l.url);
      if (k && !mapa.has(k)) mapa.set(k, { musica, versaoId: v.id });
    }
  }
  return (url: string | null) => mapa.get((url && chaveDoLink(url)) ?? '') ?? null;
}
