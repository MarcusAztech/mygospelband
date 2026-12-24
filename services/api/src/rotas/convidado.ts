import { Erro, LinkConvidado, nomeNoHinario, notaDaParte, type ItemRepertorio } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos, igrejas } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { comoChamar, dataPorExtenso } from '../servicos/avisos.js';
import { traduzirAviso } from '../idioma/push.js';
import { emTres, escapar, idiomaDoNavegador, pagina, type Idioma } from '../servicos/pagina.js';
import { itensPorCulto } from '../servicos/repertorios.js';

const Param = z.object({ igrejaId: z.uuid(), cultoId: z.uuid() });
/** O link vence dois dias depois do culto. */
const VALE_DEPOIS_MS = 2 * 86_400_000;
const NOME_SERVICO = { cifraclub: 'Cifra Club', spotify: 'Spotify', youtube: 'YouTube', youtube_music: 'YouTube Music', outro: 'Link' } as const;

const assinar = (segredo: string, igrejaId: string, cultoId: string) =>
  createHmac('sha256', segredo).update(`convidado:${igrejaId}:${cultoId}`).digest('base64url').slice(0, 32);

/** Página das músicas do encontro, que abre sem conta. */
export const linkDoRepertorio = (urlPublica: string, segredo: string, igrejaId: string, cultoId: string) =>
  `${urlPublica.replace(/\/$/, '')}/v1/repertorio/${igrejaId}/${cultoId}?t=${assinar(segredo, igrejaId, cultoId)}`;

function conferir(segredo: string, igrejaId: string, cultoId: string, t: string | undefined): boolean {
  const certo = Buffer.from(assinar(segredo, igrejaId, cultoId));
  const veio = Buffer.from(t ?? '');
  return certo.length === veio.length && timingSafeEqual(certo, veio);
}

const ESTILO = `
ol{list-style:none;margin:16px 0 0;padding:0}li{border-top:2px solid #F1EEF8;padding:14px 0}h2{font-size:18px;margin:0}
.tom{float:right;background:#4F46E5;color:#fff;font-weight:700;border-radius:10px;padding:4px 12px;margin-left:8px}
.mapa span{display:inline-block;background:#F1EEF8;border-radius:10px;padding:4px 10px;margin:0 6px 6px 0}li p{margin:6px 0}li a{display:inline-block;margin-right:14px;font-weight:700}`;

function musica(m: ItemRepertorio, idioma: Idioma): string {
  const t = emTres(idioma);
  const v = m.versao;
  const tom = m.tom ?? v?.tom;
  const min = v?.duracaoSegundos ? `${Math.floor(v.duracaoSegundos / 60)}:${String(v.duracaoSegundos % 60).padStart(2, '0')}` : null;
  const detalhes = v ? [v.nome, v.interprete !== v.nome && v.interprete, v.bpm && `${v.bpm} BPM`, v.compasso, min].filter(Boolean).join(' · ') : '';
  const mapa = v?.mapa.map((p) => `<span>${escapar(p.parte)}${p.vezes > 1 ? ` ×${p.vezes}` : ''}${notaDaParte(p) ? ` (${escapar(notaDaParte(p))})` : ''}</span>`).join('') ?? '';
  const links = v?.links.map((l) => `<a href="${escapar(l.url)}" target="_blank" rel="noopener noreferrer">${NOME_SERVICO[l.servico]}</a>`).join('') ?? '';
  return `<li>${tom ? `<span class="tom">${escapar(tom)}</span>` : ''}<h2>${m.ordem}. ${escapar(m.titulo)}</h2>`
    + (m.hino ? `<p>${nomeNoHinario(m.hino)}</p>` : '')
    + (detalhes ? `<p>${escapar(detalhes)}</p>` : '')
    + (m.canta ? `<p>${t('Quem canta', 'Canta', 'Lead vocal')}: ${escapar(m.canta.nome.split(' ')[0]!)}</p>` : '')
    + (m.recado ? `<p><b>${t('Neste encontro', 'En este encuentro', 'For this meeting')}:</b> ${escapar(m.recado)}</p>` : '')
    + (mapa ? `<p class="mapa">${mapa}</p>` : '')
    + (v?.observacoes ? `<p>${escapar(v.observacoes)}</p>` : '')
    + (links ? `<p>${links}</p>` : '') + '</li>';
}

/**
 * Página do repertório para o músico convidado, que não tem conta. O link é assinado e só mostra as músicas:
 * nada de escala, contatos, letra, cifra ou partitura, que são de uso interno da igreja.
 */
export const rotasConvidado: FastifyPluginAsyncZod<{ urlPublica: string; segredo: string }> = async (app, { urlPublica, segredo }) => {
  app.get('/igrejas/:igrejaId/cultos/:cultoId/link-convidado', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Link da página do repertório para músico de fora (liderança)',
      description: 'Abre sem conta e mostra só as músicas, sem escala, contatos, letra nem partitura. Vence dois dias depois do culto.',
      tags: ['ministério'], operationId: 'verLinkConvidado', security: [{ bearer: [] }],
      params: Param, response: { 200: LinkConvidado, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { igrejaId, cultoId } = req.params;
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const achado = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select({ data: cultos.data }).from(cultos).where(eq(cultos.id, cultoId));
      return c && { ...c, itens: (await itensPorCulto(tx, [cultoId])).get(cultoId)?.length ?? 0 };
    });
    if (!achado) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    const vale = achado.itens > 0 && achado.data.getTime() + VALE_DEPOIS_MS > Date.now();
    return { url: vale ? linkDoRepertorio(urlPublica, segredo, igrejaId, cultoId) : null };
  });

  app.get('/repertorio/:igrejaId/:cultoId', {
    schema: { hide: true, params: Param, querystring: z.object({ t: z.string().max(64).optional() }) },
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const { igrejaId, cultoId } = req.params;
    res.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').header('referrer-policy', 'no-referrer');
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    const t = emTres(idioma);
    const traduzido = (texto: string) => (idioma === 'pt' ? texto : traduzirAviso(texto, idioma === 'es' ? 0 : 1));
    // A assinatura vale como permissão só para esta igreja e este culto.
    const achado = conferir(segredo, igrejaId, cultoId, req.query.t) ? await comContexto(app.banco, { igrejaId }, async (tx) => {
      const [c] = await tx.select({ data: cultos.data, local: cultos.local, tipo_evento: cultos.tipo, titulo: cultos.titulo, igreja: igrejas.nome })
        .from(cultos).innerJoin(igrejas, eq(igrejas.id, cultos.igrejaId)).where(eq(cultos.id, cultoId));
      return c && { ...c, itens: (await itensPorCulto(tx, [cultoId])).get(cultoId) ?? [] };
    }) : undefined;
    if (!achado || achado.data.getTime() + VALE_DEPOIS_MS <= Date.now()) {
      return res.code(404).send(pagina(t('Link não encontrado', 'Enlace no encontrado', 'Link not found'), `<p>${t(
        'Esse link não vale mais. Peça um novo para a liderança da igreja.',
        'Este enlace ya no es válido. Pide uno nuevo al liderazgo de la iglesia.',
        'This link is no longer valid. Ask the church leaders for a new one.')}</p>`, '', idioma));
    }
    const lista = [...achado.itens].sort((a, b) => a.ordem - b.ordem);
    const de = comoChamar(achado).no.replace(/^no /, '');
    return pagina(t(`Repertório do ${de}`, `Repertorio · ${traduzido(comoChamar(achado).curto)}`, `Setlist · ${traduzido(comoChamar(achado).curto)}`), `
<p><strong>${escapar(traduzido(dataPorExtenso(achado.data)))}</strong><br>${escapar(achado.igreja)}${achado.local ? `<br>${escapar(achado.local)}` : ''}</p>
${lista.length ? `<ol>${lista.map((m) => musica(m, idioma)).join('')}</ol>` : `<p>${t(
      'A liderança ainda está montando o repertório. Volte mais tarde neste mesmo link.',
      'El liderazgo todavía está armando el repertorio. Vuelve más tarde a este mismo enlace.',
      'The leaders are still putting the setlist together. Come back to this same link later.')}</p>`}
<p>${t('O repertório pode mudar: abra este link de novo antes do ensaio.', 'El repertorio puede cambiar: abre este enlace de nuevo antes del ensayo.', 'The setlist may change: open this link again before rehearsal.')}</p>`, ESTILO, idioma);
  });
};
