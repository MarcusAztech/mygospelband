import { Erro, ListaPedidosOracao, MarcarPedidoOracao, OracoesParaMim, Orei, PedidoOracao, PedirOracao } from '@mgb/contratos';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { oracoesFeitas, pedidosOracao } from '../db/esquema/index.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { lerPedidoOracao, listarPedidosOracao, oracoesParaMim } from '../servicos/oracao.js';

const seguranca = [{ bearer: [] }];
const ParamMinisterio = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const ParamPedido = ParamMinisterio.extend({ pedidoId: z.uuid() });
const naoAchou = { erro: 'nao_encontrado', mensagem: 'Pedido não encontrado.' };

/**
 * Pedidos de oração do ministério. Podem falar de saúde e fé (dado sensível): o texto não vai em aviso do celular,
 * e-mail nem histórico; só quem é do ministério lê, e "só a liderança" fica entre quem pediu e a liderança.
 */
export const rotasOracao: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/eu/oracao', {
    schema: {
      summary: 'Pedidos de oração recentes esperando a minha oração',
      description: 'Para o Hoje: dos últimos 3 dias, dos ministérios de que a pessoa faz parte (ou lidera), que ainda esperam, não são dela e em que ela ainda não marcou "Orei". Até 5.',
      tags: ['ministério'], operationId: 'oracoesParaMim', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: OracoesParaMim, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => oracoesParaMim(tx));
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/oracao', {
    schema: {
      summary: 'Pedidos de oração do ministério',
      description: 'Dos últimos 30 dias, os que esperam primeiro. Só para quem é do ministério; os marcados "só a liderança" aparecem só para quem pediu e para a liderança.',
      tags: ['ministério'], operationId: 'listarPedidosOracao', security: seguranca,
      params: ParamMinisterio, response: { 200: ListaPedidosOracao, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => listarPedidosOracao(tx, req.params.ministerioId));
    return r ?? res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/oracao', {
    schema: {
      summary: 'Pedir oração ao ministério',
      description: 'Só quem é do ministério. Sem aviso no celular: o pedido aparece na página do ministério.',
      tags: ['ministério'], operationId: 'pedirOracao', security: seguranca,
      params: ParamMinisterio, body: PedirOracao, response: { 201: PedidoOracao, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [pode] = (await tx.execute<{ ok: boolean }>(sql`
        SELECT EXISTS (SELECT 1 FROM ministerios WHERE id = ${req.params.ministerioId}) AND mgb_na_conversa(${req.params.ministerioId}) AS ok`)).rows;
      if (!pode?.ok) return null;
      const [p] = await tx.insert(pedidosOracao).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, autorId: ctx.usuarioId, texto: req.body.texto, soLideranca: req.body.soLideranca,
      }).returning({ id: pedidosOracao.id });
      return lerPedidoOracao(tx, p!.id);
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return res.code(201).send(r);
  });

  app.patch('/igrejas/:igrejaId/ministerios/:ministerioId/oracao/:pedidoId', {
    schema: {
      summary: 'Marcar o pedido de oração como respondido (quem pediu)',
      tags: ['ministério'], operationId: 'marcarPedidoOracao', security: seguranca,
      params: ParamPedido, body: MarcarPedidoOracao, response: { 200: PedidoOracao, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const feito = await tx.update(pedidosOracao).set({ respondidoEm: req.body.respondido ? new Date() : null })
        .where(and(eq(pedidosOracao.id, req.params.pedidoId), eq(pedidosOracao.ministerioId, req.params.ministerioId), eq(pedidosOracao.autorId, ctx.usuarioId)))
        .returning({ id: pedidosOracao.id });
      return feito.length ? lerPedidoOracao(tx, req.params.pedidoId) : null;
    });
    return r ?? res.code(404).send(naoAchou);
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/oracao/:pedidoId', {
    schema: {
      summary: 'Apagar um pedido de oração',
      description: 'Quem pediu apaga quando quiser (apaga de verdade, com os "orei"); a liderança também pode apagar.',
      tags: ['ministério'], operationId: 'apagarPedidoOracao', security: seguranca,
      params: ParamPedido, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const apagados = await comContexto(app.banco, ctx, (tx) => tx.delete(pedidosOracao)
      .where(and(eq(pedidosOracao.id, req.params.pedidoId), eq(pedidosOracao.ministerioId, req.params.ministerioId)))
      .returning({ id: pedidosOracao.id }));
    if (!apagados.length) return res.code(404).send(naoAchou);
    return res.code(204).send(null);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/oracao/:pedidoId/orei', {
    schema: {
      summary: 'Marcar ou desmarcar "Orei" num pedido',
      tags: ['ministério'], operationId: 'oreiPeloPedido', security: seguranca,
      params: ParamPedido, response: { 200: Orei, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const p = await lerPedidoOracao(tx, req.params.pedidoId);
      if (!p || p.ministerioId !== req.params.ministerioId) return null;
      if (p.eu) await tx.delete(oracoesFeitas).where(and(eq(oracoesFeitas.pedidoId, p.id), eq(oracoesFeitas.usuarioId, ctx.usuarioId)));
      else await tx.insert(oracoesFeitas).values({ pedidoId: p.id, usuarioId: ctx.usuarioId, igrejaId: ctx.igrejaId }).onConflictDoNothing();
      const depois = (await lerPedidoOracao(tx, p.id))!;
      return { eu: depois.eu, oraram: depois.oraram };
    });
    return r ?? res.code(404).send(naoAchou);
  });
};
