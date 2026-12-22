import { PRAZO_NA_ANTHROPIC } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { autorizar, caminhoDoResponsavel, linkValido, retirar, verParaResponsavel } from '../servicos/consentimento.js';
import { escapar, pagina } from '../servicos/pagina.js';

const ESTILO = `ul{padding-left:20px;line-height:1.5}label{display:block;font-weight:700;margin:14px 0 0}
input[type=text]{font:inherit;box-sizing:border-box;width:100%;padding:12px;margin-top:6px;border:2px solid #8A84A3;border-radius:12px}
.caixa{display:flex;gap:10px;align-items:flex-start;font-weight:400;line-height:1.4}.caixa input{width:22px;height:22px;flex:none;margin:0}
.erro{background:#FDECEC;color:#8C1D1D;border-radius:12px;padding:12px}`;

const PARA_ONDE_VAI = `<h2 style="font-size:17px;margin:16px 0 0">O que acontece com os dados</h2>
<ul><li>A pergunta escrita vai para a Anthropic, empresa da inteligência artificial Claude, junto com a aula, a nota e o nível no instrumento.</li>
<li>Vai também a informação de que quem pergunta tem menos de 16 anos, para a resposta ser adequada.</li>
<li>Nome, e-mail e data de nascimento não vão. O MyGospelBand não guarda a pergunta nem a resposta.</li>
<li>${PRAZO_NA_ANTHROPIC}</li>
<li>A inteligência artificial pode errar. O professor é orientado a falar só de música.</li></ul>`;

/** Página aberta pelo responsável de quem tem menos de 16 anos. O GET só mostra; quem muda algo é o botão (POST). */
export const rotasResponsavel: FastifyPluginAsyncZod<{ segredo: string }> = async (app, { segredo }) => {
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' },
    (_req, corpo, feito) => feito(null, Object.fromEntries(new URLSearchParams(String(corpo)))));

  const params = z.object({ usuarioId: z.uuid() });
  const querystring = z.object({ t: z.string().max(64).optional() });
  const naoVale = () => pagina('Link não encontrado', '<p>Esse link não vale mais. Peça outro a quem mandou para você.</p>');

  const abrir = async (usuarioId: string, t: string | undefined) =>
    (linkValido(segredo, usuarioId, t) ? verParaResponsavel(app.banco, usuarioId) : undefined);

  function mostrar(usuarioId: string, p: NonNullable<Awaited<ReturnType<typeof abrir>>>, erro?: string, digitado = { nome: '', contato: '' }) {
    const nome = escapar(p.nome.split(' ')[0]!);
    const acao = escapar(caminhoDoResponsavel(segredo, usuarioId));
    if (!p.menor) return pagina('Não precisa de autorização', `<p>${nome} não precisa da autorização de um responsável para usar o professor de IA.</p>`);
    if (p.acesso === 'liberado') {
      return pagina('Autorização dada', `<p>${nome} pode usar o professor de IA do MyGospelBand.</p>
<p>Guarde este link: é por ele que você retira a autorização quando quiser.</p>${PARA_ONDE_VAI}
<form method="post" action="${acao}"><input type="hidden" name="acao" value="retirar"><button class="nao">Retirar a autorização</button></form>`, ESTILO);
    }
    return pagina(`${p.nome.split(' ')[0]!} quer usar o professor de IA`, `
<p>O MyGospelBand é um app para quem toca e canta na igreja. No professor de IA, ${nome} escreve uma dúvida de música e recebe uma explicação curta. Quem tem menos de 16 anos só usa com a autorização de um responsável.</p>
${PARA_ONDE_VAI}
${erro ? `<p class="erro" role="alert">${escapar(erro)}</p>` : ''}
<form method="post" action="${acao}"><input type="hidden" name="acao" value="autorizar">
<label>Seu nome completo<input type="text" name="nome" autocomplete="name" maxlength="120" required value="${escapar(digitado.nome)}"></label>
<label>Seu telefone ou e-mail<input type="text" name="contato" maxlength="120" required value="${escapar(digitado.contato)}"></label>
<label class="caixa"><input type="checkbox" name="confirmo" value="sim" required><span>Sou pai, mãe ou responsável legal e autorizo o uso do professor de IA como está explicado acima.</span></label>
<button class="sim">Autorizar</button></form>
<p>Seu nome e contato ficam guardados só como registro desta autorização. Se não quiser autorizar, é só fechar esta página.</p>`, ESTILO);
  }

  app.get('/responsavel/:usuarioId', {
    schema: { hide: true, params, querystring },
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  }, async (req, res) => {
    res.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').header('referrer-policy', 'no-referrer');
    const p = await abrir(req.params.usuarioId, req.query.t);
    return p ? mostrar(req.params.usuarioId, p) : res.code(404).send(naoVale());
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
    const p = await abrir(usuarioId, req.query.t);
    if (!p) return res.code(404).send(naoVale());
    if (acao === 'retirar') await retirar(app.banco, usuarioId);
    else if (p.menor) {
      if (nome.length < 3 || contato.length < 5 || confirmo !== 'sim') {
        return res.code(400).send(mostrar(usuarioId, p, 'Preencha o nome e o contato e marque a caixa para autorizar.', { nome, contato }));
      }
      await autorizar(app.banco, usuarioId, nome, contato);
    }
    return mostrar(usuarioId, (await abrir(usuarioId, req.query.t))!);
  });
};
