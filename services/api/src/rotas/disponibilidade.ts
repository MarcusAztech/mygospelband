import { CriarPedidoDisponibilidade, Erro, ListaPedidosDisponibilidade, PedidoDisponibilidade } from '@mgb/contratos';
import { and, eq, gte, inArray, ne } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail } from '../auth/email.js';
import { comContexto } from '../db/cliente.js';
import { auditoria, igrejas, membros, pedidosDisponibilidade, respostasDisponibilidade, usuarios } from '../db/esquema/index.js';
import type { Push } from '../servicos/push.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarPedidos, mensagensDePedidoDisponibilidade } from '../servicos/disponibilidade.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamPedido = ParamIgreja.extend({ pedidoId: z.uuid() });
const nomeDoMesCurto = (mes: string) => new Date(`${mes}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
const diaCurto = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const naoEncontrado = { erro: 'nao_encontrado', mensagem: 'Pedido não encontrado.' };

/** Disponibilidade do mês: a liderança pede, cada um marca os dias e avisa que terminou. */
export const rotasDisponibilidade: FastifyPluginAsyncZod<{ enviador: EnviadorEmail; urlPublica: string; segredo: string; push?: Push }> = async (app, opcoes) => {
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
      const todos = (await tx.select({ id: membros.usuarioId }).from(membros).where(and(eq(membros.igrejaId, ctx.igrejaId), ne(membros.usuarioId, ctx.usuarioId))))
        .flatMap((m) => (m.id ? [m.id] : []));
      if (opcoes.push && todos.length) {
        void opcoes.push.avisar(todos, {
          titulo: `Quais dias você não pode em ${nomeDoMesCurto(p.mes)}?`, corpo: `Marque até ${diaCurto(p.prazo)}. Assim a escala já sai certa.`,
          url: `/disponibilidade?igrejaId=${ctx.igrejaId}`, etiqueta: `disponibilidade-${p.id}`,
        }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push do pedido de disponibilidade não saiu'));
      }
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

  app.post('/igrejas/:igrejaId/disponibilidade/pedidos/:pedidoId/cobrar', {
    schema: {
      summary: 'Lembrar no celular quem ainda não marcou a disponibilidade (liderança)',
      description: 'Manda uma notificação a quem ainda não disse que terminou de marcar. Uma vez a cada 12 horas por pedido.',
      tags: ['ministério'], operationId: 'cobrarDisponibilidade', security: seguranca,
      params: ParamPedido,
      response: { 200: z.object({ lembrados: z.number().int() }), 401: Erro, 403: Erro, 404: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const pedido = (await listarPedidos(tx, ctx.igrejaId, ctx.usuarioId, true)).find((p) => p.id === req.params.pedidoId);
      if (!pedido) return 'nao_encontrado' as const;
      const [recente] = await tx.select({ id: auditoria.id }).from(auditoria).where(and(
        eq(auditoria.acao, 'cobrar_disponibilidade'), eq(auditoria.entidadeId, pedido.id), gte(auditoria.criadoEm, new Date(Date.now() - 12 * 3_600_000)),
      )).limit(1);
      if (recente) return 'cedo' as const;
      const ids = pedido.acompanhamento?.faltam.map((f) => f.membroId) ?? [];
      const usuariosFaltam = ids.length ? (await tx.select({ id: membros.usuarioId }).from(membros).where(inArray(membros.id, ids)))
        .flatMap((m) => (m.id && m.id !== ctx.usuarioId ? [m.id] : [])) : [];
      await auditar(tx, ctx, 'cobrar_disponibilidade', 'pedidos_disponibilidade', pedido.id, { lembrados: usuariosFaltam.length });
      return { pedido, usuarios: usuariosFaltam };
    });
    if (r === 'nao_encontrado') return res.code(404).send(naoEncontrado);
    if (r === 'cedo') return res.code(429).send({ erro: 'cedo', mensagem: 'Já lembramos há pouco. Dá para lembrar de novo daqui a 12 horas.' });
    if (opcoes.push && r.usuarios.length) {
      void opcoes.push.avisar(r.usuarios, {
        titulo: `Falta marcar ${nomeDoMesCurto(r.pedido.mes)}`, corpo: `A liderança está montando a escala. Marque até ${diaCurto(new Date(r.pedido.prazo))} os dias em que não pode.`,
        url: `/disponibilidade?igrejaId=${req.params.igrejaId}`, etiqueta: `disponibilidade-${r.pedido.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'lembrete de disponibilidade não saiu'));
    }
    return { lembrados: r.usuarios.length };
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
