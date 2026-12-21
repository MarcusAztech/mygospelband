import { Erro, LinkAgenda } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { usuarios } from '../db/esquema/index.js';
import { conferirAgenda, montarIcs, urlAgenda, type EventoAgenda } from '../servicos/agenda.js';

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
};
