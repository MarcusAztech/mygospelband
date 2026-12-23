import { Erro, ListaSugestoesMinisterio, MandarSugestao, MarcarSugestao, SugestaoMandada, SugestoesNovas } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { membros, ministerioSugestoes, ministerios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { cuidaDasSugestoes, listarSugestoes, sugestoesNovas } from '../servicos/sugestoes-ministerio.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamMinisterio = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const ParamSugestao = ParamMinisterio.extend({ sugestaoId: z.uuid() });
const naoAchou = { erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' };

/** Caixinha de sugestões do ministério: quem é dele manda (com nome ou anônimo); a liderança lê e marca como lida. */
export const rotasSugestoesMinisterio: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/sugestoes-novas', {
    schema: {
      summary: 'Sugestões não lidas nos ministérios que eu lidero',
      description: 'Para o Hoje: cada ministério (de que a pessoa é liderança, da igreja ou do ministério) com sugestões não lidas na caixinha. Para as outras pessoas, vem vazio.',
      tags: ['ministério'], operationId: 'sugestoesNovas', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: SugestoesNovas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => sugestoesNovas(tx));
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/sugestoes', {
    schema: {
      summary: 'Caixinha de sugestões do ministério',
      description: 'A liderança da igreja e quem lidera o ministério veem todas (as anônimas sem nome); as outras pessoas, só as que mandaram com nome. '
        + 'Não lidas primeiro. Até 100.',
      tags: ['ministério'], operationId: 'listarSugestoesMinisterio', security: seguranca,
      params: ParamMinisterio, response: { 200: ListaSugestoesMinisterio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => listarSugestoes(tx, req.params.ministerioId));
    return r ?? res.code(404).send(naoAchou);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/sugestoes', {
    schema: {
      summary: 'Mandar uma sugestão para a liderança do ministério',
      description: 'Só quem é do ministério (ou a liderança). Com `anonima`, o nome não é guardado em lugar nenhum. A liderança recebe aviso no celular.',
      tags: ['ministério'], operationId: 'mandarSugestaoMinisterio', security: seguranca,
      params: ParamMinisterio, body: MandarSugestao, response: { 201: SugestaoMandada, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [mi] = await tx.select({ id: ministerios.id, nome: ministerios.nome, liderId: ministerios.liderId }).from(ministerios)
        .where(and(eq(ministerios.id, req.params.ministerioId), sql`mgb_na_conversa(${ministerios.id})`));
      if (!mi) return null;
      // Id gerado aqui: a anônima não volta pelo RETURNING (quem mandou não a lê depois).
      const id = randomUUID();
      await tx.insert(ministerioSugestoes).values({
        id, igrejaId: ctx.igrejaId, ministerioId: mi.id, autorId: req.body.anonima ? null : ctx.usuarioId, texto: req.body.texto,
      });
      const lideres = await tx.select({ id: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO)));
      const [eu] = (await tx.execute<{ nome: string }>(sql`SELECT nome FROM usuarios WHERE id = ${ctx.usuarioId}`)).rows;
      const quem = new Set([...lideres.map((l) => l.id), mi.liderId].filter((x): x is string => !!x && x !== ctx.usuarioId));
      return { id, ministerio: mi.nome, quem: [...quem], nome: eu?.nome ?? 'Alguém' };
    });
    if (!r) return res.code(404).send(naoAchou);
    if (opcoes.push && r.quem.length) {
      void opcoes.push.avisar(r.quem, {
        titulo: `💡 Sugestão no ${r.ministerio}`,
        corpo: req.body.anonima ? 'Chegou uma sugestão anônima. Toque para ler.' : `${r.nome.split(' ')[0]} mandou uma sugestão. Toque para ler.`,
        url: `/ministerio/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}&aba=juntos`, etiqueta: `sugestao-${req.params.ministerioId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da sugestão não saiu'));
    }
    return res.code(201).send({ id: r.id, anonima: req.body.anonima });
  });

  app.patch('/igrejas/:igrejaId/ministerios/:ministerioId/sugestoes/:sugestaoId', {
    schema: {
      summary: 'Marcar uma sugestão como lida (liderança)',
      tags: ['ministério'], operationId: 'marcarSugestaoMinisterio', security: seguranca,
      params: ParamSugestao, body: MarcarSugestao, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await cuidaDasSugestoes(tx, req.params.ministerioId))) return 'proibido' as const;
      const feito = await tx.update(ministerioSugestoes).set({ lidaEm: req.body.lida ? new Date() : null, alteradoEm: new Date() })
        .where(and(eq(ministerioSugestoes.id, req.params.sugestaoId), eq(ministerioSugestoes.ministerioId, req.params.ministerioId)))
        .returning({ id: ministerioSugestoes.id });
      return feito.length ? 'ok' as const : 'nao_achou' as const;
    });
    if (r === 'proibido') return res.code(403).send({ erro: 'proibido', mensagem: 'Só a liderança marca as sugestões.' });
    if (r === 'nao_achou') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Sugestão não encontrada.' });
    return res.code(204).send(null);
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/sugestoes/:sugestaoId', {
    schema: {
      summary: 'Apagar uma sugestão (liderança)',
      tags: ['ministério'], operationId: 'apagarSugestaoMinisterio', security: seguranca,
      params: ParamSugestao, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await cuidaDasSugestoes(tx, req.params.ministerioId))) return 'proibido' as const;
      const feito = await tx.delete(ministerioSugestoes)
        .where(and(eq(ministerioSugestoes.id, req.params.sugestaoId), eq(ministerioSugestoes.ministerioId, req.params.ministerioId)))
        .returning({ id: ministerioSugestoes.id });
      return feito.length ? 'ok' as const : 'nao_achou' as const;
    });
    if (r === 'proibido') return res.code(403).send({ erro: 'proibido', mensagem: 'Só a liderança apaga as sugestões.' });
    if (r === 'nao_achou') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Sugestão não encontrada.' });
    return res.code(204).send(null);
  });
};
