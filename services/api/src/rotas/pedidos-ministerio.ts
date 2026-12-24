import { corpoDeBoasVindas, DecidirPedido, Erro, ListaPedidosMinisterio, PedidoMinisterio, PedirMinisterio } from '@mgb/contratos';
import { and, eq, gt, inArray, ne, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos, escalas, membros, ministerioMembros, ministerios, pedidosMinisterio } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarPedidos } from '../servicos/pedidos-ministerio.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamMinisterio = ParamIgreja.extend({ ministerioId: z.uuid() });

/** "Quero entrar neste ministério": a pessoa pede, a liderança aceita ou recusa, e cada lado recebe aviso no celular. */

const NOME_INSTRUMENTO: Record<string, string> = { voz: 'voz', teclado: 'teclado', violao: 'violão', guitarra: 'guitarra', baixo: 'baixo', bateria: 'bateria', outro: 'outro instrumento' };
const nomesDosInstrumentos = (is: string[]) => {
  const n = is.map((i) => NOME_INSTRUMENTO[i] ?? i);
  return n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n.at(-1)}`;
};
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
      const [ja] = await tx.select({ id: ministerioMembros.id, instrumentos: ministerioMembros.instrumentos }).from(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, mi.id), eq(ministerioMembros.membroId, eu!.id)));
      // Quem já participa pode pedir para tocar também outros instrumentos; o pedido guarda só os novos.
      const instrumentos = ja ? req.body.instrumentos.filter((i) => !ja.instrumentos.includes(i)) : req.body.instrumentos;
      if (ja && instrumentos.length === 0) {
        return { erro: 'ja_participa', mensagem: 'Você já faz parte deste ministério. Para pedir outro instrumento, escolha um que ainda não toca aqui.' };
      }
      const [pendente] = await tx.select({ id: pedidosMinisterio.id }).from(pedidosMinisterio)
        .where(and(eq(pedidosMinisterio.ministerioId, mi.id), eq(pedidosMinisterio.membroId, eu!.id), eq(pedidosMinisterio.estado, 'pendente')));
      if (pendente) return { erro: 'ja_pediu', mensagem: 'Seu pedido já está com a liderança.' };
      const [p] = await tx.insert(pedidosMinisterio).values({
        igrejaId: ctx.igrejaId, ministerioId: mi.id, membroId: eu!.id, instrumentos, recado: req.body.recado || null,
      }).returning({ id: pedidosMinisterio.id });
      await auditar(tx, ctx, 'pedir', 'pedidos_ministerio', p!.id, { ministerioId: mi.id, instrumentos });
      const lideres = await tx.select({ id: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO)));
      const pedido = (await listarPedidos(tx, ctx.usuarioId, { todos: true, ministerioId: mi.id })).find((x) => x.id === p!.id)!;
      return { pedido, lideres: lideres.map((l) => l.id).filter((id): id is string => !!id && id !== ctx.usuarioId), ministerio: mi.nome };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    if ('erro' in r && r.erro) return res.code(409).send({ erro: r.erro, mensagem: r.mensagem! });
    if (opcoes.push && r.lideres!.length) {
      void opcoes.push.avisar(r.lideres!, {
        ...(r.pedido!.jaParticipa
          ? { titulo: `Pedido no ${r.ministerio}`, corpo: `${r.pedido!.pessoa.nome.split(' ')[0]} quer tocar também ${nomesDosInstrumentos(r.pedido!.instrumentos)}. Toque para ver.` }
          : { titulo: `Pedido para entrar no ${r.ministerio}`, corpo: `${r.pedido!.pessoa.nome.split(' ')[0]} quer tocar com vocês. Toque para ver.` }),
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
      if (p.estado !== 'pendente') return { erro: 'ja_decidido' as const, mensagem: 'Esse pedido já foi decidido.' };
      const estado = req.body.aceitar ? 'aceito' : 'recusado';
      await tx.update(pedidosMinisterio).set({ estado, decididoPor: ctx.usuarioId, decididoEm: new Date() }).where(eq(pedidosMinisterio.id, p.id));
      const [jaEstava] = await tx.select({ id: ministerioMembros.id }).from(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, p.ministerioId), eq(ministerioMembros.membroId, p.membroId)));
      if (req.body.aceitar) {
        const instrumentos = req.body.instrumentos ?? p.instrumentos;
        // Quem já participa soma os instrumentos novos aos que já tinha.
        await tx.insert(ministerioMembros).values({ igrejaId: ctx.igrejaId, ministerioId: p.ministerioId, membroId: p.membroId, instrumentos })
          .onConflictDoUpdate({
            target: [ministerioMembros.ministerioId, ministerioMembros.membroId],
            set: { instrumentos: sql`(SELECT array_agg(DISTINCT x) FROM unnest(${ministerioMembros.instrumentos} || excluded.instrumentos) AS x)` },
          });
      }
      await auditar(tx, ctx, req.body.aceitar ? 'aceitar' : 'recusar', 'pedidos_ministerio', p.id, { ministerioId: p.ministerioId, membroId: p.membroId });
      const decidido = (await listarPedidos(tx, ctx.usuarioId, { todos: true, ministerioId: p.ministerioId })).find((x) => x.id === p.id)!;
      const [mi] = await tx.select({ boasVindas: ministerios.boasVindas }).from(ministerios).where(eq(ministerios.id, p.ministerioId));
      return { ...decidido, jaParticipa: !!jaEstava, boasVindas: mi?.boasVindas ?? null };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Pedido não encontrado.' });
    if ('erro' in r && r.erro) return res.code(409).send({ erro: r.erro, mensagem: r.mensagem });
    if (opcoes.push && r.pessoa.usuarioId) {
      void opcoes.push.avisar([r.pessoa.usuarioId], r.estado === 'aceito'
        ? { titulo: r.jaParticipa ? `Pedido aceito no ${r.ministerio}! 🎉` : `Você entrou no ${r.ministerio}! 🎉`,
          escrito: !r.jaParticipa && !!r.boasVindas?.trim(),
          corpo: r.jaParticipa ? `Agora você entra no rodízio de ${nomesDosInstrumentos(r.instrumentos)} também.` : corpoDeBoasVindas(r.boasVindas, 'A liderança aceitou seu pedido. Já dá para ser escalado.'), url: `/ministerio/${r.ministerioId}?igrejaId=${req.params.igrejaId}`, etiqueta: `pedido-${r.id}` }
        : { titulo: `Pedido para o ${r.ministerio}`, corpo: 'Desta vez a liderança não aceitou. Vale conversar com eles.', url: `/ministerio?igrejaId=${req.params.igrejaId}`, etiqueta: `pedido-${r.id}` },
      ).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da decisão não saiu'));
    }
    return r;
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/sair', {
    schema: {
      summary: 'Sair deste ministério',
      description: 'A pessoa deixa de participar e os lugares fixos dela ali deixam de valer (voltam se ela entrar de novo). As escalas já marcadas continuam: a liderança recebe aviso no celular com quantas são, para ver quem cobre.',
      tags: ['ministério'], operationId: 'sairDoMinisterio', security: seguranca,
      params: ParamMinisterio, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [eu] = await tx.select({ id: membros.id }).from(membros)
        .where(and(eq(membros.usuarioId, ctx.usuarioId), eq(membros.igrejaId, ctx.igrejaId)));
      const [mi] = await tx.select({ id: ministerios.id, nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      if (!eu || !mi) return null;
      const saiu = await tx.delete(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, mi.id), eq(ministerioMembros.membroId, eu.id))).returning({ id: ministerioMembros.id });
      if (saiu.length === 0) return null;
      await auditar(tx, ctx, 'sair', 'ministerios', mi.id, { ministerio: mi.nome });
      const marcadas = await tx.selectDistinct({ cultoId: cultos.id }).from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
        .where(and(eq(escalas.membroId, eu.id), eq(cultos.ministerioId, mi.id), gt(cultos.data, new Date()),
          ne(escalas.confirmacao, 'recusado'), eq(escalas.rascunho, false)));
      const lideres = await tx.select({ id: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO)));
      const [nome] = await tx.execute<{ nome: string | null }>(sql`SELECT nome FROM usuarios WHERE id = ${ctx.usuarioId}`).then((x) => x.rows);
      return { ministerio: mi, marcadas: marcadas.length, nome: nome?.nome ?? 'Alguém',
        lideres: lideres.map((l) => l.id).filter((id): id is string => !!id && id !== ctx.usuarioId) };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Você não participa deste ministério.' });
    if (opcoes.push && r.lideres.length) {
      const primeiro = r.nome.split(' ')[0];
      void opcoes.push.avisar(r.lideres, {
        titulo: `${primeiro} saiu do ${r.ministerio.nome}`,
        corpo: r.marcadas === 0 ? 'Não tinha nenhum encontro marcado.'
          : `Ainda está em ${r.marcadas === 1 ? '1 encontro marcado' : `${r.marcadas} encontros marcados`}: vale ver quem cobre.`,
        url: `/ministerio/${r.ministerio.id}?igrejaId=${req.params.igrejaId}`, etiqueta: `saiu-${r.ministerio.id}-${ctx.usuarioId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push de quem saiu não saiu'));
    }
    return res.code(204).send(null);
  });
};
