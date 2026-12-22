import { createServer, type Server, type ServerResponse } from 'node:http';
import { z } from 'zod';
import { DEMONSTRACOES } from './musico.js';
import { PAGINA } from './pagina.js';

const nota = z.number().int().min(0).max(127);
const Acao = z.union([
  z.object({ acao: z.literal('tocar'), quem: z.enum(DEMONSTRACOES), bpm: z.number().min(20).max(300), erroMs: z.number().min(0).max(500) }),
  z.object({ acao: z.literal('parar') }),
  z.object({ acao: z.literal('nota'), instrumento: z.enum(['bateria', 'teclado']), nota, ligada: z.boolean() }),
  z.object({ acao: z.literal('nota'), instrumento: z.literal('corda'), corda: z.number().int().min(1).max(6), nota, ligada: z.boolean() }),
]);
export type Acao = z.infer<typeof Acao>;

/** Página para tocar e ver o módulo. Só atende este computador: o pedido de outro site não traz o cabeçalho nem o endereço certo. */
export function criarServidor({ estado, agir }: { estado: () => object; agir: (a: Acao) => void }): Server {
  const json = (res: ServerResponse, codigo: number, corpo: object) =>
    res.writeHead(codigo, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(corpo));

  return createServer((req, res) => {
    void (async () => {
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return json(res, 403, { mensagem: 'Só neste computador.' });
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, {
          'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'",
        }).end(PAGINA);
        return;
      }
      if (req.method === 'GET' && req.url === '/estado') return json(res, 200, estado());
      if (req.method !== 'POST' || req.url !== '/acao') return json(res, 404, { mensagem: 'Não encontrado.' });
      if (req.headers['content-type'] !== 'application/json') return json(res, 415, { mensagem: 'Mande JSON.' });
      let corpo = '';
      for await (const parte of req) {
        corpo += parte;
        if (corpo.length > 2000) return json(res, 413, { mensagem: 'Pedido grande demais.' });
      }
      let a;
      try { a = Acao.parse(JSON.parse(corpo)); } catch { return json(res, 400, { mensagem: 'Pedido inválido.' }); }
      agir(a);
      return json(res, 200, estado());
    })().catch(() => { if (!res.headersSent) json(res, 500, { mensagem: 'Algo deu errado.' }); });
  });
}
