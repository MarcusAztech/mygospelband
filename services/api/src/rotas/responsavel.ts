import { PRAZO_NA_ANTHROPIC } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { autorizar, caminhoDoResponsavel, linkValido, retirar, verParaResponsavel } from '../servicos/consentimento.js';
import { emTres, escapar, idiomaDoNavegador, pagina, type Idioma } from '../servicos/pagina.js';

const ESTILO = `ul{padding-left:20px;line-height:1.5}label{display:block;font-weight:700;margin:14px 0 0}
input[type=text]{font:inherit;box-sizing:border-box;width:100%;padding:12px;margin-top:6px;border:2px solid #8A84A3;border-radius:12px}
.caixa{display:flex;gap:10px;align-items:flex-start;font-weight:400;line-height:1.4}.caixa input{width:22px;height:22px;flex:none;margin:0}
.erro{background:#FDECEC;color:#8C1D1D;border-radius:12px;padding:12px}`;

const PRAZO = [
  PRAZO_NA_ANTHROPIC,
  'Anthropic borra la pregunta y la respuesta en un plazo de 30 días, pero puede conservar por más tiempo lo que se marque por seguridad o exija la ley.',
  'Anthropic deletes the question and the answer within 30 days, but may keep longer anything flagged for safety or required by law.',
] as const;

const paraOndeVai = (idioma: Idioma) => {
  const t = emTres(idioma);
  return `<h2 style="font-size:17px;margin:16px 0 0">${t('O que acontece com os dados', 'Qué pasa con los datos', 'What happens to the data')}</h2>
<ul><li>${t('A pergunta escrita vai para a Anthropic, empresa da inteligência artificial Claude, junto com a aula, a nota e o nível no instrumento.',
    'La pregunta escrita se envía a Anthropic, la empresa de la inteligencia artificial Claude, junto con la lección, la nota y el nivel en el instrumento.',
    'The written question goes to Anthropic, the company behind the Claude AI, along with the lesson, the score and the level on the instrument.')}</li>
<li>${t('Vai também a informação de que quem pergunta tem menos de 16 anos, para a resposta ser adequada.',
    'También se informa que quien pregunta tiene menos de 16 años, para que la respuesta sea adecuada.',
    'It also says the person asking is under 16, so the answer is appropriate.')}</li>
<li>${t('Nome, e-mail e data de nascimento não vão. O MyGospelBand não guarda a pergunta nem a resposta.',
    'El nombre, el correo y la fecha de nacimiento no se envían. MyGospelBand no guarda la pregunta ni la respuesta.',
    'Name, email and date of birth are not sent. MyGospelBand does not keep the question or the answer.')}</li>
<li>${t(...PRAZO)}</li>
<li>${t('A inteligência artificial pode errar. O professor é orientado a falar só de música.',
    'La inteligencia artificial puede equivocarse. El profesor tiene la instrucción de hablar solo de música.',
    'The AI can make mistakes. The teacher is instructed to talk only about music.')}</li></ul>`;
};

/** Página aberta pelo responsável de quem tem menos de 16 anos. O GET só mostra; quem muda algo é o botão (POST). */
export const rotasResponsavel: FastifyPluginAsyncZod<{ segredo: string }> = async (app, { segredo }) => {
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' },
    (_req, corpo, feito) => feito(null, Object.fromEntries(new URLSearchParams(String(corpo)))));

  const params = z.object({ usuarioId: z.uuid() });
  const querystring = z.object({ t: z.string().max(64).optional() });
  const naoVale = (idioma: Idioma) => {
    const t = emTres(idioma);
    return pagina(t('Link não encontrado', 'Enlace no encontrado', 'Link not found'), `<p>${t(
      'Esse link não vale mais. Peça outro a quem mandou para você.',
      'Este enlace ya no es válido. Pide otro a quien te lo envió.',
      'This link is no longer valid. Ask whoever sent it for another one.')}</p>`, '', idioma);
  };

  const abrir = async (usuarioId: string, t: string | undefined) =>
    (linkValido(segredo, usuarioId, t) ? verParaResponsavel(app.banco, usuarioId) : undefined);

  function mostrar(idioma: Idioma, usuarioId: string, p: NonNullable<Awaited<ReturnType<typeof abrir>>>, erro?: string, digitado = { nome: '', contato: '' }) {
    const t = emTres(idioma);
    const nome = escapar(p.nome.split(' ')[0]!);
    const acao = escapar(caminhoDoResponsavel(segredo, usuarioId));
    if (!p.menor) {
      return pagina(t('Não precisa de autorização', 'No necesita autorización', 'No permission needed'), `<p>${t(
        `${nome} não precisa da autorização de um responsável para usar o professor de IA.`,
        `${nome} no necesita la autorización de un responsable para usar el profesor de IA.`,
        `${nome} doesn't need a guardian's permission to use the AI teacher.`)}</p>`, '', idioma);
    }
    if (p.acesso === 'liberado') {
      return pagina(t('Autorização dada', 'Autorización concedida', 'Permission given'), `<p>${t(
        `${nome} pode usar o professor de IA do MyGospelBand.`,
        `${nome} puede usar el profesor de IA de MyGospelBand.`,
        `${nome} can use the MyGospelBand AI teacher.`)}</p>
<p>${t('Guarde este link: é por ele que você retira a autorização quando quiser.', 'Guarda este enlace: con él puedes retirar la autorización cuando quieras.', 'Keep this link: use it to withdraw permission whenever you like.')}</p>${paraOndeVai(idioma)}
<form method="post" action="${acao}"><input type="hidden" name="acao" value="retirar"><button class="nao">${t('Retirar a autorização', 'Retirar la autorización', 'Withdraw permission')}</button></form>`, ESTILO, idioma);
    }
    const primeiro = p.nome.split(' ')[0]!;
    return pagina(t(`${primeiro} quer usar o professor de IA`, `${primeiro} quiere usar el profesor de IA`, `${primeiro} wants to use the AI teacher`), `
<p>${t(
      `O MyGospelBand é um app para quem toca e canta na igreja. No professor de IA, ${nome} escreve uma dúvida de música e recebe uma explicação curta. Quem tem menos de 16 anos só usa com a autorização de um responsável.`,
      `MyGospelBand es una app para quienes tocan y cantan en la iglesia. En el profesor de IA, ${nome} escribe una duda de música y recibe una explicación corta. Los menores de 16 años solo lo usan con la autorización de un responsable.`,
      `MyGospelBand is an app for people who play and sing at church. With the AI teacher, ${nome} types a music question and gets a short explanation. Anyone under 16 can only use it with a guardian's permission.`)}</p>
${paraOndeVai(idioma)}
${erro ? `<p class="erro" role="alert">${escapar(erro)}</p>` : ''}
<form method="post" action="${acao}"><input type="hidden" name="acao" value="autorizar">
<label>${t('Seu nome completo', 'Tu nombre completo', 'Your full name')}<input type="text" name="nome" autocomplete="name" maxlength="120" required value="${escapar(digitado.nome)}"></label>
<label>${t('Seu telefone ou e-mail', 'Tu teléfono o correo', 'Your phone or email')}<input type="text" name="contato" maxlength="120" required value="${escapar(digitado.contato)}"></label>
<label class="caixa"><input type="checkbox" name="confirmo" value="sim" required><span>${t(
      'Sou pai, mãe ou responsável legal e autorizo o uso do professor de IA como está explicado acima.',
      'Soy padre, madre o responsable legal y autorizo el uso del profesor de IA como se explica arriba.',
      'I am a parent or legal guardian and I allow the use of the AI teacher as explained above.')}</span></label>
<button class="sim">${t('Autorizar', 'Autorizar', 'Allow')}</button></form>
<p>${t(
      'Seu nome e contato ficam guardados só como registro desta autorização. Se não quiser autorizar, é só fechar esta página.',
      'Tu nombre y contacto se guardan solo como registro de esta autorización. Si no quieres autorizar, basta con cerrar esta página.',
      'Your name and contact are kept only as a record of this permission. If you don\'t want to allow it, just close this page.')}</p>`, ESTILO, idioma);
  }

  app.get('/responsavel/:usuarioId', {
    schema: { hide: true, params, querystring },
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  }, async (req, res) => {
    res.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').header('referrer-policy', 'no-referrer');
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    const p = await abrir(req.params.usuarioId, req.query.t);
    return p ? mostrar(idioma, req.params.usuarioId, p) : res.code(404).send(naoVale(idioma));
  });

  app.post('/responsavel/:usuarioId', {
    schema: {
      hide: true, params, querystring,
      body: z.object({
        acao: z.enum(['autorizar', 'retirar']), nome: z.string().trim().max(120).default(''),
        contato: z.string().trim().max(120).default(''), confirmo: z.string().max(10).optional(),
      }),
    },
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const { usuarioId } = req.params;
    const { acao, nome, contato, confirmo } = req.body;
    res.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').header('referrer-policy', 'no-referrer');
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    const p = await abrir(usuarioId, req.query.t);
    if (!p) return res.code(404).send(naoVale(idioma));
    if (acao === 'retirar') await retirar(app.banco, usuarioId);
    else if (p.menor) {
      if (nome.length < 3 || contato.length < 5 || confirmo !== 'sim') {
        return res.code(400).send(mostrar(idioma, usuarioId, p, emTres(idioma)('Preencha o nome e o contato e marque a caixa para autorizar.',
          'Escribe el nombre y el contacto y marca la casilla para autorizar.', 'Fill in the name and contact and tick the box to allow it.'), { nome, contato }));
      }
      await autorizar(app.banco, usuarioId, nome, contato);
    }
    return mostrar(idioma, usuarioId, (await abrir(usuarioId, req.query.t))!);
  });
};
