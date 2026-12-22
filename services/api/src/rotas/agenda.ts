import { Erro, LinkAgenda } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { igrejas, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import {
  conferirAgenda, conferirAgendaIgreja, montarIcs, montarIcsIgreja, urlAgenda, urlAgendaIgreja, type EncontroAgenda, type EventoAgenda,
} from '../servicos/agenda.js';
import { repertoriosParaUsuario } from '../servicos/repertorios.js';
import type { ItemRepertorio } from '@mgb/contratos';

interface OpcoesRotasAgenda { segredo: string; urlPublica: string }
const seguranca = [{ bearer: [] }];

/**
 * Agenda das minhas escalas em .ics: o Google Agenda, o Apple Calendário e o Outlook assinam
 * o link e atualizam sozinhos. Sem credencial nova: o link é a credencial, e dá para trocar.
 */
export const rotasAgenda: FastifyPluginAsyncZod<OpcoesRotasAgenda> = async (app, { segredo, urlPublica }) => {
  async function versao(usuarioId: string) {
    const r = await app.banco.execute<{ nome: string; versao: number | null }>(sql`select * from mgb_agenda_versao(${usuarioId})`);
    return r.rows[0];
  }

  app.get('/agenda/:arquivo', {
    schema: { hide: true, params: z.object({ arquivo: z.string().max(120) }) },
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const m = /^([0-9a-f-]{36})-([A-Za-z0-9_-]{32})\.ics$/.exec(req.params.arquivo);
    const u = m ? await versao(m[1]!) : undefined;
    if (!m || !u || !conferirAgenda(segredo, m[1]!, u.versao, m[2]!)) {
      return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Agenda não encontrada. Gere um link novo no app, em Perfil.' });
    }
    const eventos = await app.banco.execute<EventoAgenda & Record<string, unknown>>(sql`select * from mgb_agenda_do_usuario(${m[1]!})`);
    // Repertório só dos próximos encontros: o passado não precisa e a leitura passa pelo RLS de cada igreja.
    const proximos = eventos.rows.filter((e) => new Date(e.data).getTime() > Date.now() - 6 * 3600_000).map((e) => e.culto_id);
    const repertorios = await repertoriosParaUsuario(app.banco, m[1]!, [...new Set(proximos)]).catch(() => new Map<string, ItemRepertorio[]>());
    for (const e of eventos.rows) e.repertorio = repertorios.get(e.culto_id);
    return res.type('text/calendar; charset=utf-8').header('cache-control', 'private, max-age=300')
      .send(montarIcs(u.nome, eventos.rows, urlPublica));
  });

  app.get('/eu/agenda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Link da agenda das minhas escalas (.ics), se estiver ligada',
      tags: ['login'], operationId: 'verAgenda', security: seguranca,
      response: { 200: LinkAgenda, 401: Erro },
    },
  }, async (req) => {
    const u = await versao(req.usuarioId!);
    return { url: u?.versao != null && u.versao > 0 ? urlAgenda(urlPublica, segredo, req.usuarioId!, u.versao) : null };
  });

  app.post('/eu/agenda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Liga a agenda ou troca o link (o link antigo para de funcionar)',
      tags: ['login'], operationId: 'novoLinkAgenda', security: seguranca,
      response: { 200: LinkAgenda, 401: Erro },
    },
  }, async (req) => {
    const [u] = await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.update(usuarios).set({ agendaVersao: sql`abs(coalesce(${usuarios.agendaVersao}, 0)) + 1` })
        .where(eq(usuarios.id, req.usuarioId!)).returning({ versao: usuarios.agendaVersao }));
    return { url: urlAgenda(urlPublica, segredo, req.usuarioId!, u!.versao!) };
  });

  app.delete('/eu/agenda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Desliga a agenda (o link para de funcionar)',
      tags: ['login'], operationId: 'desligarAgenda', security: seguranca,
      response: { 200: LinkAgenda, 401: Erro },
    },
  }, async (req) => {
    await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.update(usuarios).set({ agendaVersao: sql`-abs(coalesce(${usuarios.agendaVersao}, 0)) - 1` }).where(eq(usuarios.id, req.usuarioId!)));
    return { url: null };
  });

  // ---------- Agenda da igreja inteira ----------

  async function versaoIgreja(igrejaId: string) {
    const r = await app.banco.execute<{ nome: string; versao: number | null }>(sql`select * from mgb_agenda_igreja_versao(${igrejaId})`);
    return r.rows[0];
  }
  const ParamIgreja = z.object({ igrejaId: z.uuid() });

  app.get('/agenda-igreja/:arquivo', {
    // ?ministerio=<nome>: só os encontros desse ministério (mesmo link assinado da igreja, só filtra).
    schema: { hide: true, params: z.object({ arquivo: z.string().max(120) }), querystring: z.object({ ministerio: z.string().trim().min(1).max(120).optional() }) },
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const m = /^([0-9a-f-]{36})-([A-Za-z0-9_-]{32})\.ics$/.exec(req.params.arquivo);
    const i = m ? await versaoIgreja(m[1]!) : undefined;
    if (!m || !i || !conferirAgendaIgreja(segredo, m[1]!, i.versao, m[2]!)) {
      return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Agenda não encontrada. Peça o link novo à liderança.' });
    }
    const encontros = await app.banco.execute<EncontroAgenda & Record<string, unknown>>(sql`select * from mgb_agenda_da_igreja(${m[1]!})`);
    const so = req.query.ministerio;
    const lista = so ? encontros.rows.filter((e) => e.ministerio?.trim().toLowerCase() === so.toLowerCase()) : encontros.rows;
    return res.type('text/calendar; charset=utf-8').header('cache-control', 'private, max-age=300')
      .send(montarIcsIgreja(so ? `${i.nome} · ${lista[0]?.ministerio ?? so}` : i.nome, lista, urlPublica));
  });

  app.get('/igrejas/:igrejaId/agenda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Link da agenda da igreja inteira (.ics), se a liderança ligou',
      description: 'Todos os cultos, ensaios e eventos, com quem toca e o repertório. Qualquer membro vê o link.',
      tags: ['igrejas'], operationId: 'verAgendaIgreja', security: seguranca,
      params: ParamIgreja, response: { 200: LinkAgenda, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const i = await versaoIgreja(ctx.igrejaId);
    return { url: i?.versao != null && i.versao > 0 ? urlAgendaIgreja(urlPublica, segredo, ctx.igrejaId, i.versao) : null };
  });

  app.post('/igrejas/:igrejaId/agenda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Liga a agenda da igreja ou troca o link (liderança; o antigo para de funcionar)',
      tags: ['igrejas'], operationId: 'novoLinkAgendaIgreja', security: seguranca,
      params: ParamIgreja, response: { 200: LinkAgenda, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const [i] = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.update(igrejas).set({ agendaVersao: sql`abs(coalesce(${igrejas.agendaVersao}, 0)) + 1` })
        .where(eq(igrejas.id, ctx.igrejaId)).returning({ versao: igrejas.agendaVersao });
      await auditar(tx, ctx, 'ligar_agenda', 'igrejas', ctx.igrejaId, {});
      return r;
    });
    return { url: urlAgendaIgreja(urlPublica, segredo, ctx.igrejaId, i!.versao!) };
  });

  app.delete('/igrejas/:igrejaId/agenda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Desliga a agenda da igreja (liderança; o link para de funcionar)',
      tags: ['igrejas'], operationId: 'desligarAgendaIgreja', security: seguranca,
      params: ParamIgreja, response: { 200: LinkAgenda, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    await comContexto(app.banco, ctx, async (tx) => {
      await tx.update(igrejas).set({ agendaVersao: sql`-abs(coalesce(${igrejas.agendaVersao}, 0)) - 1` }).where(eq(igrejas.id, ctx.igrejaId));
      await auditar(tx, ctx, 'desligar_agenda', 'igrejas', ctx.igrejaId, {});
    });
    return { url: null };
  });
};
