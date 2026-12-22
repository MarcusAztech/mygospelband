import type { LinkMusica } from '@mgb/contratos';

/** Toca o repertório inteiro em sequência no YouTube, sem conta e sem baixar nada. */

const ID = /^[\w-]{11}$/;
/** O YouTube aceita até 50 vídeos num endereço destes. */
const MAXIMO = 50;

/** Código do vídeo em youtu.be/…, watch?v=…, shorts/…, live/… ou embed/…. Lista, canal e busca não têm. */
export function idDoVideo(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const partes = u.pathname.split('/').filter(Boolean);
  const casa = u.hostname.toLowerCase();
  const id = casa === 'youtu.be' ? partes[0]
    : casa !== 'youtube.com' && !casa.endsWith('.youtube.com') ? null
      : partes[0] === 'watch' ? u.searchParams.get('v')
        : ['shorts', 'live', 'embed'].includes(partes[0] ?? '') ? partes[1] : null;
  return id && ID.test(id) ? id : null;
}

/**
 * Endereço que toca, na ordem do repertório, as músicas com link do YouTube. Nulo com menos de duas:
 * para uma só, o link da própria música já serve.
 */
export function ouvirTudo(itens: { versao: { links: LinkMusica[] } | null }[]): { url: string; quantas: number } | null {
  const ids = itens.flatMap((i) => {
    const links = i.versao?.links ?? [];
    const achados = [...links.filter((l) => l.servico === 'youtube'), ...links.filter((l) => l.servico === 'youtube_music')].map((l) => idDoVideo(l.url));
    return achados.find((id) => id !== null) ?? [];
  }).slice(0, MAXIMO);
  return ids.length < 2 ? null : { url: `https://www.youtube.com/watch_videos?video_ids=${ids.join(',')}`, quantas: ids.length };
}
