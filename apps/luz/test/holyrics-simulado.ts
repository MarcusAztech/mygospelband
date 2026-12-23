import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

interface Slide { text: string; slide_description?: string }
/** Um Holyrics de mentira, com as respostas descritas em github.com/holyrics/API-Server. */
export async function holyricsSimulado(musicas: { id: string; title: string; artist?: string; slides: Slide[] }[], porta = 0) {
  const h = { feitos: [] as { em: number; acao: string; corpo: Record<string, any> }[], atual: null as null | { type: string; id: string; slide: number }, lista: [] as string[], endereco: '', token: 'abc', fechar: () => new Promise((r) => s.close(r)) };
  const s = createServer(async (req, res) => {
    let texto = '';
    for await (const p of req) texto += p;
    const url = new URL(req.url!, 'http://x');
    const acao = url.pathname.replace('/api/', '');
    const corpo = JSON.parse(texto || '{}');
    const responder = (data?: unknown) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ status: 'ok', ...(data === undefined ? {} : { data }) }));
    const erro = (error: string) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ status: 'error', error }));
    if (url.searchParams.get('token') !== h.token) return erro('invalid token');
    const ficha = (m: (typeof musicas)[number]) => ({ id: m.id, title: m.title, artist: m.artist ?? '' });
    if (acao === 'GetSongPlaylist') return responder(musicas.filter((m) => h.lista.includes(m.id)).map(ficha));
    if (acao === 'SearchSong') return responder(musicas.filter((m) => m.title.toLowerCase().includes(corpo.text.toLowerCase())).map(ficha));
    if (acao === 'GetCurrentPresentation') {
      const m = h.atual?.type === 'song' ? musicas.find((x) => x.id === h.atual!.id) : null;
      if (!h.atual) return responder(null);
      return responder({ id: `a${h.atual.id}`, type: h.atual.type, name: '', ...(m && { song_id: m.id, slide_number: h.atual.slide + 1, total_slides: m.slides.length, ...(corpo.include_slides && { slides: m.slides.map((x, i) => ({ number: i + 1, ...x })) }) }) });
    }
    h.feitos.push({ em: Date.now(), acao, corpo });
    if (acao === 'ShowSong') { h.atual = { type: 'song', id: corpo.id, slide: 0 }; return responder(); }
    if (acao === 'ActionGoToIndex') { h.atual!.slide = corpo.index; return responder(); }
    return erro('invalid action');
  });
  await new Promise<void>((r) => s.listen(porta, '127.0.0.1', r));
  h.endereco = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  return h;
}
