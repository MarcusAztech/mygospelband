import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { z } from 'zod';
import { ComandoCadastro, explicarCanais, type Cadastro } from './cadastro.js';
import { acharModelo, buscarModelos, ORIGEM } from './modelos.js';
import { PAGINA_LUZES } from './pagina-luzes.js';
import { PAGINA } from './pagina.js';
import { PAGINA_PALCO } from './pagina-palco.js';
import { ComandoPalco, type Palco } from './palco.js';

const Comando = z.discriminatedUnion('acao', [
  z.object({ acao: z.enum(['proxima', 'anterior', 'geral']) }),
  z.object({ acao: z.literal('ir'), musica: z.number().int().min(0), parte: z.number().int().min(0) }),
  z.object({ acao: z.literal('automatico'), ligar: z.boolean() }),
  z.object({ acao: z.literal('banda'), ligar: z.boolean() }),
  z.object({ acao: z.literal('culto'), id: z.uuid() }),
]);
export type Comando = z.infer<typeof Comando>;

/** A página já reduz a foto antes de mandar; isto é só o limite. */
const FOTO_MAXIMA = 4_000_000;

async function lerCorpo(req: IncomingMessage, maximo: number): Promise<Buffer | null> {
  const partes: Buffer[] = [];
  let tamanho = 0;
  for await (const p of req as AsyncIterable<Buffer>) {
    tamanho += p.length;
    if (tamanho > maximo) return null;
    partes.push(p);
  }
  return Buffer.concat(partes);
}

const resumo = (t: string) => createHash('sha256').update(t).digest();

/**
 * Página de quem opera, servida na rede da igreja. Todo pedido leva a senha no cabeçalho
 * (outro site aberto no celular não consegue mandar esse cabeçalho).
 */
export function criarServidor({ senha, estado, comandar, palco, cadastro }: { senha: string; estado: () => object; comandar: (c: Comando) => void; palco?: Palco; cadastro?: Cadastro }): Server {
  const certa = resumo(senha);
  // Dez erros por minuto para cada aparelho: seis números não caem na tentativa.
  const erros = new Map<string, number>();
  let desde = 0;

  const json = (res: ServerResponse, codigo: number, corpo: object) =>
    res.writeHead(codigo, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(corpo));

  const entrou = (req: IncomingMessage, res: ServerResponse) => {
    if (Date.now() - desde > 60_000) { erros.clear(); desde = Date.now(); }
    const quem = req.socket.remoteAddress ?? '';
    const n = erros.get(quem) ?? 0;
    if (n >= 10) { json(res, 429, { mensagem: 'Muitas tentativas. Espere um minuto.' }); return false; }
    const dada = req.headers['x-senha'];
    if (typeof dada === 'string' && timingSafeEqual(resumo(dada), certa)) return true;
    if (dada) erros.set(quem, n + 1);
    json(res, 401, { mensagem: 'Senha errada.' });
    return false;
  };

  /** Foto e marcação das luzes. */
  const noPalco = async (caminho: string, req: IncomingMessage, res: ServerResponse, p: Palco) => {
    if (caminho === '/palco/estado' && req.method === 'GET') return json(res, 200, p.estado());
    if (caminho === '/palco/foto' && req.method === 'GET') {
      const foto = await p.lerFoto();
      if (!foto) return json(res, 404, { mensagem: 'Ainda não há foto.' });
      return res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(foto);
    }
    let erro: string | null = null;
    if (caminho === '/palco/foto' && req.method === 'DELETE') await p.apagarFoto();
    else if (caminho === '/palco/foto' && req.method === 'PUT') {
      const foto = await lerCorpo(req, FOTO_MAXIMA);
      if (!foto) return json(res, 413, { mensagem: 'A foto é grande demais.' });
      erro = await p.trocarFoto(foto);
    } else if (caminho === '/palco/comando' && req.method === 'POST') {
      const corpo = await lerCorpo(req, 2000);
      if (!corpo) return json(res, 413, { mensagem: 'Pedido grande demais.' });
      let c;
      try { c = ComandoPalco.parse(JSON.parse(corpo.toString())); } catch { return json(res, 400, { mensagem: 'Comando inválido.' }); }
      erro = await p.comandar(c);
    } else return json(res, 404, { mensagem: 'Não encontrado.' });
    return erro ? json(res, 400, { mensagem: erro }) : json(res, 200, p.estado());
  };

  /** Tela de cadastro das luzes. */
  const noCadastro = async (url: URL, req: IncomingMessage, res: ServerResponse, k: Cadastro) => {
    const caminho = url.pathname;
    if (req.method === 'GET' && caminho === '/luzes/estado') return json(res, 200, k.estado());
    if (req.method === 'GET' && caminho === '/luzes/modelos') return json(res, 200, { ...buscarModelos(url.searchParams.get('busca') ?? '', url.searchParams.get('tipo') ?? undefined), origem: ORIGEM });
    if (req.method === 'GET' && caminho === '/luzes/modelo') {
      const m = acharModelo(url.searchParams.get('id') ?? '');
      return m ? json(res, 200, { ...m, modos: m.modos.map((x) => ({ ...x, trechos: x.trechos ?? 1, explicado: explicarCanais(x.canais) })) }) : json(res, 404, { mensagem: 'Esse modelo não está na lista.' });
    }
    if (req.method !== 'POST' || caminho !== '/luzes/comando') return json(res, 404, { mensagem: 'Não encontrado.' });
    const corpo = await lerCorpo(req, 8000);
    if (!corpo) return json(res, 413, { mensagem: 'Pedido grande demais.' });
    let c;
    try { c = ComandoCadastro.parse(JSON.parse(corpo.toString())); } catch { return json(res, 400, { mensagem: 'Preencha todos os campos.' }); }
    const erro = await k.comandar(c);
    return erro ? json(res, 400, { mensagem: erro }) : json(res, 200, k.estado());
  };

  return createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://luz');
      const caminho = url.pathname;
      const pagina = { '/': PAGINA, '/palco': PAGINA_PALCO, '/luzes': PAGINA_LUZES }[caminho];
      if (req.method === 'GET' && pagina) {
        res.writeHead(200, {
          'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src blob:",
        }).end(pagina);
        return;
      }
      if (palco && caminho.startsWith('/palco/')) {
        if (entrou(req, res)) await noPalco(caminho, req, res, palco);
        return;
      }
      if (cadastro && caminho.startsWith('/luzes/')) {
        if (entrou(req, res)) await noCadastro(url, req, res, cadastro);
        return;
      }
      if (caminho !== '/estado' && caminho !== '/comando') return json(res, 404, { mensagem: 'Não encontrado.' });
      if (!entrou(req, res)) return;
      if (req.method === 'GET' && caminho === '/estado') return json(res, 200, estado());
      if (req.method === 'POST' && caminho === '/comando') {
        const corpo = await lerCorpo(req, 2000);
        if (!corpo) return json(res, 413, { mensagem: 'Pedido grande demais.' });
        let c;
        try { c = Comando.parse(JSON.parse(corpo.toString())); } catch { return json(res, 400, { mensagem: 'Comando inválido.' }); }
        comandar(c);
        return json(res, 200, estado());
      }
      return json(res, 405, { mensagem: 'Método não aceito.' });
    })().catch(() => { if (!res.headersSent) json(res, 500, { mensagem: 'Algo deu errado.' }); });
  });
}
