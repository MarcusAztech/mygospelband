import { DecidirPedido, Erro, ListaPedidosMinisterio, PedidoMinisterio, PedirMinisterio } from '@mgb/contratos';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { membros, ministerioMembros, ministerios, pedidosMinisterio } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarPedidos } from '../servicos/pedidos-ministerio.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamMinisterio = ParamIgreja.extend({ ministerioId: z.uuid() });

/** "Quero entrar neste ministério": a pessoa pede, a liderança aceita ou recusa, e cada lado recebe aviso no celular. */
export const rotasPedidosMinisterio: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/pedidos-ministerio', {
    schema: {
      summary: 'Pedidos para entrar em ministério',
      description: 'A liderança vê os de todos; as outras pessoas, só os seus. Por padrão só os pendentes (`todos=true` traz os decididos também).',
      tags: ['ministério'], operationId: 'listarPedidosMinisterio', security: seguranca,
      params: ParamIgreja, querystring: z.object({ todos: z.enum(['true', 'false']).optional(), ministerioId: z.uuid().optional() }),
      response: { 200: ListaPedidosMinisterio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarPedidos(tx, ctx.usuarioId, { todos: req.query.todos === 'true', ministerioId: req.query.ministerioId })) };
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/pedidos', {
    schema: {
      summary: 'Pedir para entrar no ministério',
      description: 'Um pedido pendente por pessoa e ministério. A liderança recebe aviso no celular.',
      tags: ['ministério'], operationId: 'pedirMinisterio', security: seguranca,
      params: ParamMinisterio, body: PedirMinisterio, response: { 201: PedidoMinisterio, 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [mi] = await tx.select({ id: ministerios.id, nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      if (!mi) return null;
      const [eu] = await tx.select({ id: membros.id }).from(membros).where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, ctx.usuarioId)));
      const [ja] = await tx.select({ id: ministerioMembros.id }).from(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, mi.id), eq(ministerioMembros.membroId, eu!.id)));
      if (ja) return { erro: 'ja_participa', mensagem: 'Você já faz parte deste ministério.' };
      const [pendente] = await tx.select({ id: pedidosMinisterio.id }).from(pedidosMinisterio)
        .where(and(eq(pedidosMinisterio.ministerioId, mi.id), eq(pedidosMinisterio.membroId, eu!.id), eq(pedidosMinisterio.estado, 'pendente')));
      if (pendente) return { erro: 'ja_pediu', mensagem: 'Seu pedido já está com a liderança.' };
      const [p] = await tx.insert(pedidosMinisterio).values({
        igrejaId: ctx.igrejaId, ministerioId: mi.id, membroId: eu!.id, instrumentos: req.body.instrumentos, recado: req.body.recado || null,
      }).returning({ id: pedidosMinisterio.id });
      await auditar(tx, ctx, 'pedir', 'pedidos_ministerio', p!.id, { ministerioId: mi.id, instrumentos: req.body.instrumentos });
      const lideres = await tx.select({ id: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO)));
      const pedido = (await listarPedidos(tx, ctx.usuarioId, { todos: true, ministerioId: mi.id })).find((x) => x.id === p!.id)!;
      return { pedido, lideres: lideres.map((l) => l.id).filter((id): id is string => !!id && id !== ctx.usuarioId), ministerio: mi.nome };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    if ('erro' in r && r.erro) return res.code(409).send({ erro: r.erro, mensagem: r.mensagem! });
    if (opcoes.push && r.lideres!.length) {
      void opcoes.push.avisar(r.lideres!, {
        titulo: `Pedido para entrar no ${r.ministerio}`, corpo: `${r.pedido!.pessoa.nome.split(' ')[0]} quer tocar com vocês. Toque para ver.`,
        url: `/ministerio?igrejaId=${req.params.igrejaId}`, etiqueta: `pedido-${r.pedido!.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push do pedido não saiu'));
    }
    return res.code(201).send(r.pedido!);
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/pedidos/meu', {
    schema: {
      summary: 'Desistir do meu pedido pendente', tags: ['ministério'], operationId: 'cancelarPedidoMinisterio', security: seguranca,
      params: ParamMinisterio, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const n = await comContexto(app.banco, ctx, async (tx) => (await tx.delete(pedidosMinisterio).where(and(
      eq(pedidosMinisterio.ministerioId, req.params.ministerioId), eq(pedidosMinisterio.estado, 'pendente'),
      sql`${pedidosMinisterio.membroId} IN (SELECT id FROM membros WHERE usuario_id = ${ctx.usuarioId})`,
    )).returning({ id: pedidosMinisterio.id })).length);
    if (!n) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Nenhum pedido pendente.' });
    return res.code(204).send(null);
  });

  app.post('/igrejas/:igrejaId/pedidos-ministerio/:pedidoId/decidir', {
    schema: {
      summary: 'Aceitar ou recusar um pedido (liderança)',
      description: 'Aceitar põe a pessoa no ministério com os instrumentos do pedido (ou os que vierem aqui). A pessoa recebe aviso no celular.',
      tags: ['ministério'], operationId: 'decidirPedidoMinisterio', security: seguranca,
      params: ParamIgreja.extend({ pedidoId: z.uuid() }), body: DecidirPedido,
      response: { 200: PedidoMinisterio, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [p] = await tx.select().from(pedidosMinisterio).where(eq(pedidosMinisterio.id, req.params.pedidoId)).for('update');
      if (!p) return null;
      if (p.estado !== 'pendente') return { erro: 'ja_decidido', mensagem: 'Esse pedido já foi decidido.' };
      const estado = req.body.aceitar ? 'aceito' : 'recusado';
      await tx.update(pedidosMinisterio).set({ estado, decididoPor: ctx.usuarioId, decididoEm: new Date() }).where(eq(pedidosMinisterio.id, p.id));
      if (req.body.aceitar) {
        const instrumentos = req.body.instrumentos ?? p.instrumentos;
        await tx.insert(ministerioMembros).values({ igrejaId: ctx.igrejaId, ministerioId: p.ministerioId, membroId: p.membroId, instrumentos })
          .onConflictDoUpdate({ target: [ministerioMembros.ministerioId, ministerioMembros.membroId], set: { instrumentos } });
      }
      await auditar(tx, ctx, req.body.aceitar ? 'aceitar' : 'recusar', 'pedidos_ministerio', p.id, { ministerioId: p.ministerioId, membroId: p.membroId });
      return (await listarPedidos(tx, ctx.usuarioId, { todos: true, ministerioId: p.ministerioId })).find((x) => x.id === p.id)!;
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Pedido não encontrado.' });
    if ('erro' in r) return res.code(409).send(r);
    if (opcoes.push && r.pessoa.usuarioId) {
      void opcoes.push.avisar([r.pessoa.usuarioId], r.estado === 'aceito'
        ? { titulo: `Você entrou no ${r.ministerio}! 🎉`, corpo: 'A liderança aceitou seu pedido. Já dá para ser escalado.', url: `/ministerio/${r.ministerioId}?igrejaId=${req.params.igrejaId}`, etiqueta: `pedido-${r.id}` }
        : { titulo: `Pedido para o ${r.ministerio}`, corpo: 'Desta vez a liderança não aceitou. Vale conversar com eles.', url: `/ministerio?igrejaId=${req.params.igrejaId}`, etiqueta: `pedido-${r.id}` },
      ).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da decisão não saiu'));
    }
    return r;
  });
};
