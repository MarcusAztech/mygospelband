import { servicoDoLink, type DadosDoLink } from '@mgb/contratos';

/**
 * Lê título e artista de um link colado, para adiantar o cadastro.
 * - YouTube, YouTube Music e Spotify: oEmbed oficial, que devolve só o título e o canal.
 * - Cifra Club: sai do próprio endereço (/artista/musica/), sem abrir a página.
 * Nunca busca letra, cifra ou áudio. Só fala com os dois endereços fixos abaixo.
 */
export type Buscar = (url: string, opcoes: { signal: AbortSignal; redirect: 'error' }) => Promise<Pick<Response, 'ok' | 'json'>>;

const OEMBED = {
  youtube: 'https://www.youtube.com/oembed?format=json&url=',
  spotify: 'https://open.spotify.com/oembed?url=',
};

export async function lerLink(url: string, buscar: Buscar = fetch): Promise<DadosDoLink | null> {
  const servico = servicoDoLink(url);
  if (!servico) return null;
  const vazio: DadosDoLink = { servico, url, titulo: null, interprete: null, versao: null };
  if (servico === 'cifraclub') return { ...vazio, ...doCifraClub(url) };
  if (servico === 'outro') return vazio;
  const base = servico === 'spotify' ? OEMBED.spotify : OEMBED.youtube;
  // O oEmbed conhece o vídeo pelo endereço do YouTube comum.
  const alvo = url.replace('://music.youtube.com/', '://www.youtube.com/');
  try {
    const r = await buscar(base + encodeURIComponent(alvo), { signal: AbortSignal.timeout(4000), redirect: 'error' });
    if (!r.ok) return vazio;
    const corpo = await r.json() as { title?: unknown; author_name?: unknown };
    if (typeof corpo.title !== 'string') return vazio;
    const canal = typeof corpo.author_name === 'string' ? corpo.author_name : null;
    return { ...vazio, ...separarTitulo(corpo.title.slice(0, 300), canal?.slice(0, 120) ?? null) };
  } catch {
    // Sem resposta do serviço, o link continua valendo; a pessoa digita o título.
    return vazio;
  }
}

function doCifraClub(url: string): Pick<DadosDoLink, 'titulo' | 'interprete'> {
  const [artista, musica] = new URL(url).pathname.split('/').filter(Boolean);
  if (!artista || !musica) return { titulo: null, interprete: null };
  return { titulo: deSlug(musica), interprete: deSlug(artista) };
}

/** "porque-ele-vive" → "Porque Ele Vive" (o endereço não tem acento; a pessoa ajusta). */
function deSlug(slug: string): string {
  return slug.split('-').filter(Boolean).map((p) => p[0]!.toUpperCase() + p.slice(1)).join(' ').slice(0, 120);
}

const VERSOES: [RegExp, string][] = [
  [/ao vivo|\blive\b/i, 'Ao vivo'],
  [/ac[uú]stic[oa]?/i, 'Acústica'],
  [/playback|instrumental/i, 'Playback'],
  [/est[uú]dio|studio/i, 'Estúdio'],
];
const RUIDO = /v[ií]deo|clipe|oficial|official|lyric|letra|legendado|\b(hd|4k)\b|[aá]udio/i;

/** "Artista - Música (Ao Vivo) [Clipe Oficial]" → artista, música e versão. */
export function separarTitulo(bruto: string, canal: string | null): Pick<DadosDoLink, 'titulo' | 'interprete' | 'versao'> {
  const versao = VERSOES.find(([r]) => r.test(bruto))?.[1] ?? null;
  const descartavel = (t: string) => RUIDO.test(t) || VERSOES.some(([r]) => r.test(t));
  // Tira só os parênteses e trechos que falam da gravação; "(Tetelestai)" faz parte do nome.
  const limpo = bruto
    .replace(/[([][^()[\]]*[)\]]/g, (t) => (descartavel(t) ? '' : t))
    .split('|')[0]!;
  const partes = limpo.split(/\s+[-–—]\s+/).map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p, i) => p && (i === 0 || !descartavel(p)));
  const doCanal = canal?.replace(/\s+-\s+(Topic|Tema)$/i, '').replace(/\s*(VEVO|Oficial|Official)$/i, '').trim() || null;
  const igual = (a: string, b: string | null) => !!b && a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0;
  let titulo = partes[0] ?? bruto.trim();
  let interprete = doCanal;
  if (partes.length >= 2) {
    // O costume é "Artista - Música"; se a segunda parte for o canal, está invertido.
    const invertido = igual(partes[1]!, doCanal);
    titulo = invertido ? partes[0]! : partes[1]!;
    interprete = invertido ? partes[1]! : partes[0]!;
  }
  return { titulo: titulo.slice(0, 160), interprete, versao };
}
