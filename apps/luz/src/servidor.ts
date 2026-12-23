import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { z } from 'zod';
import { PAGINA } from './pagina.js';

const Comando = z.discriminatedUnion('acao', [
  z.object({ acao: z.enum(['proxima', 'anterior', 'geral']) }),
  z.object({ acao: z.literal('ir'), musica: z.number().int().min(0), parte: z.number().int().min(0) }),
  z.object({ acao: z.literal('automatico'), ligar: z.boolean() }),
  z.object({ acao: z.literal('banda'), ligar: z.boolean() }),
  z.object({ acao: z.literal('culto'), id: z.uuid() }),
]);
export type Comando = z.infer<typeof Comando>;

const resumo = (t: string) => createHash('sha256').update(t).digest();

/**
 * Página de quem opera, servida na rede da igreja. Todo pedido leva a senha no cabeçalho
 * (outro site aberto no celular não consegue mandar esse cabeçalho).
 */
export function criarServidor({ senha, estado, comandar }: { senha: string; estado: () => object; comandar: (c: Comando) => void }): Server {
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

  return createServer((req, res) => {
    void (async () => {
      const caminho = (req.url ?? '/').split('?')[0];
      if (req.method === 'GET' && caminho === '/') {
        res.writeHead(200, {
          'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'",
        }).end(PAGINA);
        return;
      }
      if (caminho !== '/estado' && caminho !== '/comando') return json(res, 404, { mensagem: 'Não encontrado.' });
      if (!entrou(req, res)) return;
      if (req.method === 'GET' && caminho === '/estado') return json(res, 200, estado());
      if (req.method === 'POST' && caminho === '/comando') {
        let corpo = '';
        for await (const parte of req) {
          corpo += parte;
          if (corpo.length > 2000) return json(res, 413, { mensagem: 'Pedido grande demais.' });
        }
        let c;
        try { c = Comando.parse(JSON.parse(corpo)); } catch { return json(res, 400, { mensagem: 'Comando inválido.' }); }
        comandar(c);
        return json(res, 200, estado());
      }
      return json(res, 405, { mensagem: 'Método não aceito.' });
    })().catch(() => { if (!res.headersSent) json(res, 500, { mensagem: 'Algo deu errado.' }); });
  });
}
