import { CriarPedidoDisponibilidade, Erro, ListaPedidosDisponibilidade, PedidoDisponibilidade } from '@mgb/contratos';
import { and, eq, ne } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail } from '../auth/email.js';
import { comContexto } from '../db/cliente.js';
import { igrejas, membros, pedidosDisponibilidade, respostasDisponibilidade, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarPedidos, mensagensDePedidoDisponibilidade } from '../servicos/disponibilidade.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamPedido = ParamIgreja.extend({ pedidoId: z.uuid() });
const naoEncontrado = { erro: 'nao_encontrado', mensagem: 'Pedido não encontrado.' };

/** Disponibilidade do mês: a liderança pede, cada um marca os dias e avisa que terminou. */
export const rotasDisponibilidade: FastifyPluginAsyncZod<{ enviador: EnviadorEmail; urlPublica: string; segredo: string }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/disponibilidade/pedidos', {
    schema: {
      summary: 'Pedidos de disponibilidade do mês atual em diante',
      description: 'Cada pedido diz se eu já respondi. Para a liderança, traz também quem respondeu e quem falta.',
      tags: ['ministério'], operationId: 'listarPedidosDisponibilidade', security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaPedidosDisponibilidade, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const gestao = PAPEIS_GESTAO.includes(ctx.papel);
    return { itens: await comContexto(app.banco, ctx, (tx) => listarPedidos(tx, ctx.igrejaId, ctx.usuarioId, gestao)) };
  });

  app.post('/igrejas/:igrejaId/disponibilidade/pedidos', {
    schema: {
      summary: 'Pedir a todos que marquem os dias em que não podem num mês (liderança)',
      description: 'Um pedido por mês (409 se já existe). Com avisarPorEmail, manda e-mail a cada membro com avisos ligados, menos quem pediu.',
      tags: ['ministério'], operationId: 'pedirDisponibilidade', security: seguranca,
      params: ParamIgreja, body: CriarPedidoDisponibilidade,
      response: { 201: PedidoDisponibilidade, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [p] = await tx.insert(pedidosDisponibilidade).values({
        igrejaId: ctx.igrejaId, mes: req.body.mes, prazo: new Date(req.body.prazo), autorId: ctx.usuarioId,
      }).onConflictDoNothing().returning();
      if (!p) return null;
      await auditar(tx, ctx, 'pedir_disponibilidade', 'pedidos_disponibilidade', p.id, { mes: p.mes, prazo: p.prazo.toISOString() });
      const itens = await listarPedidos(tx, ctx.igrejaId, ctx.usuarioId, true);
      const pedido = itens.find((i) => i.id === p.id)!;
      if (!req.body.avisarPorEmail) return { pedido, mensagens: [] };
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const [eu] = await tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
      const pessoas = await tx.select({ usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
        .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(usuarios.avisosEmail, true), ne(usuarios.id, ctx.usuarioId)));
      return {
        pedido,
        mensagens: mensagensDePedidoDisponibilidade({
          igreja: igreja?.nome ?? '', igrejaId: ctx.igrejaId, quemPede: eu?.nome ?? 'A liderança', mes: p.mes, prazo: p.prazo,
          pessoas, urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
        }),
      };
    });
    if (!r) return res.code(409).send({ erro: 'ja_pedido', mensagem: 'Já existe um pedido para esse mês.' });
    for (const m of r.mensagens) void opcoes.enviador.enviar(m).catch((erro: unknown) => app.log.warn({ err: erro }, 'pedido de disponibilidade não saiu'));
    return res.code(201).send(r.pedido);
  });

  app.delete('/igrejas/:igrejaId/disponibilidade/pedidos/:pedidoId', {
    schema: {
      summary: 'Apagar um pedido de disponibilidade (liderança)',
      tags: ['ministério'], operationId: 'apagarPedidoDisponibilidade', security: seguranca,
      params: ParamPedido,
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.delete(pedidosDisponibilidade).where(eq(pedidosDisponibilidade.id, req.params.pedidoId)).returning();
      if (r[0]) await auditar(tx, ctx, 'apagar', 'pedidos_disponibilidade', r[0].id, { mes: r[0].mes });
      return r.length > 0;
    });
    if (!ok) return res.code(404).send(naoEncontrado);
    return res.code(204).send(null);
  });

  app.post('/igrejas/:igrejaId/disponibilidade/pedidos/:pedidoId/resposta', {
    schema: {
      summary: 'Avisar que terminei de marcar os dias (ou que posso em todos)',
      description: 'Pode chamar de novo sem problema. Os dias em si são marcados em /indisponibilidades.',
      tags: ['ministério'], operationId: 'responderPedidoDisponibilidade', security: seguranca,
      params: ParamPedido,
      response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const [p] = await tx.select({ id: pedidosDisponibilidade.id, mes: pedidosDisponibilidade.mes }).from(pedidosDisponibilidade)
        .where(eq(pedidosDisponibilidade.id, req.params.pedidoId));
      if (!p) return false;
      const [eu] = await tx.select({ id: membros.id }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, ctx.usuarioId)));
      const r = await tx.insert(respostasDisponibilidade).values({ igrejaId: ctx.igrejaId, pedidoId: p.id, membroId: eu!.id })
        .onConflictDoNothing().returning({ id: respostasDisponibilidade.id });
      if (r[0]) await auditar(tx, ctx, 'responder_disponibilidade', 'pedidos_disponibilidade', p.id, { mes: p.mes });
      return true;
    });
    if (!ok) return res.code(404).send(naoEncontrado);
    return res.code(204).send(null);
  });
};
