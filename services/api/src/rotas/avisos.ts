import { Erro, PreferenciasAvisos } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { usuarios } from '../db/esquema/index.js';
import { conferir, dataPorExtenso } from '../servicos/avisos.js';
import { chaveDoRetorno, meuRetorno, salvarRetorno } from '../servicos/retornos.js';
import { traduzirAviso } from '../idioma/push.js';
import { emTres, escapar, idiomaDoNavegador, pagina, type Idioma } from '../servicos/pagina.js';

interface OpcoesRotasAvisos { segredo: string }

const NOMES = {
  pendente: ['ainda sem resposta', 'todavía sin respuesta', 'no reply yet'],
  confirmado: ['confirmado', 'confirmado', 'confirmed'],
  recusado: ['não vai poder', 'no puede', 'can\'t make it'],
} as const;

const naoVale = (idioma: Idioma, extra = '') => {
  const t = emTres(idioma);
  return pagina(t('Link não encontrado', 'Enlace no encontrado', 'Link not found'),
    `<p>${t('Esse link não vale mais.', 'Este enlace ya no es válido.', 'This link is no longer valid.')}${extra}</p>`, '', idioma);
};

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

  function paginaDaEscala(idioma: Idioma, escalaId: string, token: string, e: NonNullable<Awaited<ReturnType<typeof verEscala>>>, aviso?: string) {
    const t = emTres(idioma);
    const traduzido = (texto: string) => (idioma === 'pt' ? texto : traduzirAviso(texto, idioma === 'es' ? 0 : 1));
    const acao = (r: string) => `/v1/avisos/escala/${escalaId}?t=${encodeURIComponent(token)}&r=${r}`;
    const passou = new Date(e.data).getTime() < Date.now();
    const nome = escapar(e.nome.split(' ')[0]!);
    const de = e.ministerio ? escapar(e.ministerio) : '';
    return pagina(t(`${e.funcao} na ${e.igreja}`, `${traduzido(e.funcao)} en ${e.igreja}`, `${traduzido(e.funcao)} at ${e.igreja}`), `
<p>${aviso ? `<strong>${escapar(aviso)}</strong><br>` : ''}${t(
      `${nome}, você está na escala${de ? ` do ${de}` : ''}:`,
      `${nome}, estás en la programación${de ? ` de ${de}` : ''}:`,
      `${nome}, you're on the ${de ? `${de} ` : ''}schedule:`)}</p>
<p><strong>${escapar(traduzido(dataPorExtenso(e.data)))}</strong>${e.local ? `<br>${escapar(e.local)}` : ''}<br>${t('Sua resposta', 'Tu respuesta', 'Your reply')}: <strong>${NOMES[e.confirmacao][{ pt: 0, es: 1, en: 2 }[idioma] as 0 | 1 | 2]}</strong></p>
${passou ? `<p>${t('Esse culto já passou.', 'Este culto ya pasó.', 'This service has already happened.')}</p>` : `
<form method="post" action="${acao('confirmado')}"><button class="sim">${t('Vou estar lá', 'Allí estaré', 'I\'ll be there')}</button></form>
<form method="post" action="${acao('recusado')}"><button class="nao">${t('Não vou poder', 'No podré', 'I can\'t make it')}</button></form>`}
<p><a href="/">${t('Abrir o MyGospelBand', 'Abrir MyGospelBand', 'Open MyGospelBand')}</a></p>`, '', idioma);
  }

  app.get('/avisos/escala/:escalaId', {
    schema: { hide: true, params: ParamEscala, querystring: Assinado },
  }, async (req, res) => {
    const { escalaId } = req.params;
    const e = conferir(segredo, 'escala', escalaId, req.query.t) ? await verEscala(escalaId) : undefined;
    res.type('text/html; charset=utf-8');
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    const t = emTres(idioma);
    if (!e) return res.code(404).send(naoVale(idioma, ` ${t('Abra o app para ver a sua escala.', 'Abre la app para ver tu programación.', 'Open the app to see your schedule.')}</p><p><a href="/">${t('Abrir o MyGospelBand', 'Abrir MyGospelBand', 'Open MyGospelBand')}</a>`));
    return paginaDaEscala(idioma, escalaId, req.query.t!, e);
  });

  app.post('/avisos/escala/:escalaId', {
    schema: { hide: true, params: ParamEscala, querystring: Assinado.extend({ r: z.enum(['confirmado', 'recusado']) }) },
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const { escalaId } = req.params;
    res.type('text/html; charset=utf-8');
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    const t = emTres(idioma);
    if (!conferir(segredo, 'escala', escalaId, req.query.t)) return res.code(404).send(naoVale(idioma));
    const r = await app.banco.execute<{ ok: boolean }>(sql`select mgb_escala_responder_por_aviso(${escalaId}, ${req.query.r}::confirmacao_escala) as ok`);
    const e = await verEscala(escalaId);
    if (!e) return res.code(404).send(pagina(t('Link não encontrado', 'Enlace no encontrado', 'Link not found'),
      `<p>${t('Essa escala foi apagada.', 'Esta programación fue borrada.', 'This schedule entry was deleted.')}</p>`, '', idioma));
    const aviso = !r.rows[0]?.ok ? t('Não deu para mudar: o culto já passou.', 'No se pudo cambiar: el culto ya pasó.', 'Couldn\'t change it: the service has already happened.')
      : req.query.r === 'confirmado' ? t('Obrigado! A liderança já vê que você confirmou.', '¡Gracias! El liderazgo ya ve que confirmaste.', 'Thank you! The leaders can see you confirmed.')
        : t('Tudo bem, a liderança já foi avisada.', 'Está bien, ya avisamos al liderazgo.', 'All right, the leaders have been told.');
    return paginaDaEscala(idioma, escalaId, req.query.t!, e, aviso);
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
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    const t = emTres(idioma);
    if (!conferir(segredo, 'parar', req.query.u, req.query.t)) return res.code(404).send(naoVale(idioma));
    return pagina(t('Parar os avisos por e-mail?', '¿Dejar de recibir avisos por correo?', 'Stop email notices?'), `<p>${t(
      'Você deixa de receber por e-mail os avisos de escala e o lembrete da véspera. Dá para ligar de novo no app, em Perfil.',
      'Dejarás de recibir por correo los avisos de programación y el recordatorio de la víspera. Puedes activarlos de nuevo en la app, en Perfil.',
      'You will stop getting schedule notices and the day-before reminder by email. You can turn them back on in the app, under Profile.')}</p>
<form method="post" action="/v1/avisos/parar?u=${req.query.u}&t=${encodeURIComponent(req.query.t!)}"><button class="sim">${t('Parar os avisos', 'Dejar de recibir', 'Stop notices')}</button></form>`, '', idioma);
  });

  app.post('/avisos/parar', {
    schema: { hide: true, querystring: ParamParar },
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (req, res) => {
    res.type('text/html; charset=utf-8');
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    const t = emTres(idioma);
    if (!conferir(segredo, 'parar', req.query.u, req.query.t)) return res.code(404).send(naoVale(idioma));
    await app.banco.execute(sql`select mgb_avisos_parar(${req.query.u})`);
    return pagina(t('Pronto', 'Listo', 'Done'), `<p>${t(
      'Você não recebe mais os avisos por e-mail. Para ligar de novo, abra o app em Perfil.',
      'Ya no recibirás avisos por correo. Para activarlos de nuevo, abre la app en Perfil.',
      'You will no longer get email notices. To turn them back on, open the app under Profile.')}</p><p><a href="/perfil">${t('Abrir o Perfil', 'Abrir Perfil', 'Open Profile')}</a></p>`, '', idioma);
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
