import { Erro, PreferenciasAvisos } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { usuarios } from '../db/esquema/index.js';
import { conferir, dataPorExtenso } from '../servicos/avisos.js';
import { chaveDoRetorno, meuRetorno, salvarRetorno } from '../servicos/retornos.js';
import { escapar, pagina } from '../servicos/pagina.js';

interface OpcoesRotasAvisos { segredo: string }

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

  // Botão "Foi demais"/"Foi bem" da notificação do "como foi": grava a nota sem abrir o app (link assinado).
  app.post('/avisos/retorno/:cultoId', {
    schema: { hide: true, params: z.object({ cultoId: z.uuid() }), querystring: z.object({ i: z.uuid(), u: z.uuid(), n: z.coerce.number().int().min(1).max(3), t: z.string().max(64) }) },
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const { cultoId } = req.params;
    const { i, u, n, t } = req.query;
    if (!conferir(segredo, 'retorno', chaveDoRetorno(cultoId, i, u, n), t)) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Esse link não vale mais.' });
    const r = await comContexto(app.banco, { usuarioId: u, igrejaId: i }, async (tx) => {
      // Já contou pelo app (talvez com comentário): o botão não apaga o que estava.
      const ja = await meuRetorno(tx, cultoId, { usuarioId: u, lideranca: false });
      if (ja?.retorno) return ja;
      return salvarRetorno(tx, { usuarioId: u, igrejaId: i }, cultoId, false, { nota: n as 1 | 2 | 3, funcionou: null, melhorar: null });
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' });
    if ('erro' in r) return res.code(409).send({ erro: 'fora_da_janela', mensagem: r.erro });
    return { ok: true };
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
