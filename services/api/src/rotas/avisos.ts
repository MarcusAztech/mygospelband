import { Erro, PreferenciasAvisos } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { usuarios } from '../db/esquema/index.js';
import { conferir, dataPorExtenso } from '../servicos/avisos.js';

interface OpcoesRotasAvisos { segredo: string }

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Página simples (sem o app) para quem abre o link do e-mail. */
function pagina(titulo: string, corpo: string): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${escapar(titulo)} · MyGospelBand</title>
<style>body{font-family:system-ui,sans-serif;background:#FBF8F3;color:#1B1838;margin:0;padding:24px;display:flex;justify-content:center}
main{max-width:420px;width:100%;background:#fff;border-radius:24px;padding:24px;box-shadow:0 2px 0 #E8E2D6}
h1{font-size:22px;margin:0 0 12px}p{line-height:1.5}form{display:inline}
button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:12px 20px;margin:6px 6px 0 0;cursor:pointer}
.sim{background:#4F46E5;color:#fff}.nao{background:#F1EEF8;color:#1B1838}a{color:#4F46E5}</style></head>
<body><main><h1>${escapar(titulo)}</h1>${corpo}</main></body></html>`;
}

const NOMES = { pendente: 'ainda sem resposta', confirmado: 'confirmado', recusado: 'não vai poder' } as const;

/**
 * Links que chegam por e-mail: responder a escala e parar de receber avisos.
 * O GET só mostra a página; quem muda algo é o botão (POST), para leitores de e-mail
 * que abrem os links sozinhos não confirmarem nada por engano.
 */
export const rotasAvisos: FastifyPluginAsyncZod<OpcoesRotasAvisos> = async (app, { segredo }) => {
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' },
    (_req, corpo, feito) => feito(null, Object.fromEntries(new URLSearchParams(String(corpo)))));

  const ParamEscala = z.object({ escalaId: z.uuid() });
  const Assinado = z.object({ t: z.string().max(64).optional() });

  async function verEscala(escalaId: string) {
    const r = await app.banco.execute<{ nome: string; igreja: string; ministerio: string | null; data: string; local: string | null;
      funcao: string; confirmacao: keyof typeof NOMES }>(sql`select * from mgb_escala_do_aviso(${escalaId})`);
    return r.rows[0];
  }

  function paginaDaEscala(escalaId: string, t: string, e: NonNullable<Awaited<ReturnType<typeof verEscala>>>, aviso?: string) {
    const acao = (r: string) => `/v1/avisos/escala/${escalaId}?t=${encodeURIComponent(t)}&r=${r}`;
    const passou = new Date(e.data).getTime() < Date.now();
    return pagina(`${e.funcao} na ${e.igreja}`, `
<p>${aviso ? `<strong>${escapar(aviso)}</strong><br>` : ''}${escapar(e.nome.split(' ')[0]!)}, você está na escala${e.ministerio ? ` do ${escapar(e.ministerio)}` : ''}:</p>
<p><strong>${escapar(dataPorExtenso(e.data))}</strong>${e.local ? `<br>${escapar(e.local)}` : ''}<br>Sua resposta: <strong>${NOMES[e.confirmacao]}</strong></p>
${passou ? '<p>Esse culto já passou.</p>' : `
<form method="post" action="${acao('confirmado')}"><button class="sim">Vou estar lá</button></form>
<form method="post" action="${acao('recusado')}"><button class="nao">Não vou poder</button></form>`}
<p><a href="/">Abrir o MyGospelBand</a></p>`);
  }

  app.get('/avisos/escala/:escalaId', {
    schema: { hide: true, params: ParamEscala, querystring: Assinado },
  }, async (req, res) => {
    const { escalaId } = req.params;
    const e = conferir(segredo, 'escala', escalaId, req.query.t) ? await verEscala(escalaId) : undefined;
    res.type('text/html; charset=utf-8');
    if (!e) return res.code(404).send(pagina('Link não encontrado', '<p>Esse link não vale mais. Abra o app para ver a sua escala.</p><p><a href="/">Abrir o MyGospelBand</a></p>'));
    return paginaDaEscala(escalaId, req.query.t!, e);
  });

  app.post('/avisos/escala/:escalaId', {
    schema: { hide: true, params: ParamEscala, querystring: Assinado.extend({ r: z.enum(['confirmado', 'recusado']) }) },
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const { escalaId } = req.params;
    res.type('text/html; charset=utf-8');
    if (!conferir(segredo, 'escala', escalaId, req.query.t)) return res.code(404).send(pagina('Link não encontrado', '<p>Esse link não vale mais.</p>'));
    const r = await app.banco.execute<{ ok: boolean }>(sql`select mgb_escala_responder_por_aviso(${escalaId}, ${req.query.r}::confirmacao_escala) as ok`);
    const e = await verEscala(escalaId);
    if (!e) return res.code(404).send(pagina('Link não encontrado', '<p>Essa escala foi apagada.</p>'));
    const aviso = !r.rows[0]?.ok ? 'Não deu para mudar: o culto já passou.'
      : req.query.r === 'confirmado' ? 'Obrigado! A liderança já vê que você confirmou.' : 'Tudo bem, a liderança já foi avisada.';
    return paginaDaEscala(escalaId, req.query.t!, e, aviso);
  });

  const ParamParar = z.object({ u: z.uuid(), t: z.string().max(64).optional() });
  app.get('/avisos/parar', { schema: { hide: true, querystring: ParamParar } }, async (req, res) => {
    res.type('text/html; charset=utf-8');
    if (!conferir(segredo, 'parar', req.query.u, req.query.t)) return res.code(404).send(pagina('Link não encontrado', '<p>Esse link não vale mais.</p>'));
    return pagina('Parar os avisos por e-mail?', `<p>Você deixa de receber por e-mail os avisos de escala e o lembrete da véspera. Dá para ligar de novo no app, em Perfil.</p>
<form method="post" action="/v1/avisos/parar?u=${req.query.u}&t=${encodeURIComponent(req.query.t!)}"><button class="sim">Parar os avisos</button></form>`);
  });

  app.post('/avisos/parar', {
    schema: { hide: true, querystring: ParamParar },
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (req, res) => {
    res.type('text/html; charset=utf-8');
    if (!conferir(segredo, 'parar', req.query.u, req.query.t)) return res.code(404).send(pagina('Link não encontrado', '<p>Esse link não vale mais.</p>'));
    await app.banco.execute(sql`select mgb_avisos_parar(${req.query.u})`);
    return pagina('Pronto', '<p>Você não recebe mais os avisos por e-mail. Para ligar de novo, abra o app em Perfil.</p><p><a href="/perfil">Abrir o Perfil</a></p>');
  });

  app.put('/eu/avisos', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Liga ou desliga os avisos da escala por e-mail',
      tags: ['login'], operationId: 'definirAvisos', security: [{ bearer: [] }],
      body: PreferenciasAvisos,
      response: { 200: PreferenciasAvisos, 401: Erro },
    },
  }, async (req) => {
    await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.update(usuarios).set({ avisosEmail: req.body.email }).where(eq(usuarios.id, req.usuarioId!)));
    return { email: req.body.email };
  });
};
