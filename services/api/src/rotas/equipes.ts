import { EquipeEscalada, Equipe, Erro, ListaEquipes, SalvarEquipe } from '@mgb/contratos';
import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import { cultos, equipes, membros, ministerios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarEquipes } from '../servicos/equipes.js';
import { listarCultos } from '../servicos/ministerio.js';
import { escalarEmLote } from '../servicos/escalar-lote.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamEquipe = ParamIgreja.extend({ equipeId: z.uuid() });
/** rascunho=true deixa só para a liderança até publicar; false avisa na hora; sem ele, segue o que já está no encontro. */
const QueryRascunho = z.object({ rascunho: z.enum(['true', 'false']).optional() });
const pedido = (q: { rascunho?: 'true' | 'false' }) => (q.rascunho ? q.rascunho === 'true' : undefined);
const naoEncontrada = { erro: 'nao_encontrado', mensagem: 'Equipe não encontrada.' };

/** Os membros da equipe e o ministério dela precisam ser desta igreja. */
async function equipeValida(tx: Transacao, igrejaId: string, equipe: SalvarEquipe): Promise<boolean> {
  if (equipe.ministerioId) {
    const [m] = await tx.select({ id: ministerios.id }).from(ministerios).where(eq(ministerios.id, equipe.ministerioId));
    if (!m) return false;
  }
  const ids = equipe.itens.map((i) => i.membroId);
  const unicos = [...new Set(ids)];
  const achados = await tx.select({ id: membros.id }).from(membros).where(and(eq(membros.igrejaId, igrejaId), inArray(membros.id, unicos)));
  return achados.length === unicos.length;
}

/** Equipes fixas da escala: a liderança salva o time e escala todo mundo de uma vez. */
export const rotasEquipes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/equipes', {
    schema: {
      summary: 'Equipes fixas da escala',
      tags: ['ministério'], operationId: 'listarEquipes', security: seguranca,
      params: ParamIgreja, response: { 200: ListaEquipes, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarEquipes(tx, ctx.igrejaId)) };
  });

  app.post('/igrejas/:igrejaId/equipes', {
    schema: {
      summary: 'Criar uma equipe fixa (liderança)',
      tags: ['ministério'], operationId: 'criarEquipe', security: seguranca,
      params: ParamIgreja, body: SalvarEquipe, response: { 201: Equipe, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await equipeValida(tx, ctx.igrejaId, req.body))) return null;
      const [e] = await tx.insert(equipes).values({
        igrejaId: ctx.igrejaId, nome: req.body.nome, ministerioId: req.body.ministerioId ?? null, itens: req.body.itens,
      }).returning();
      await auditar(tx, ctx, 'criar', 'equipes', e!.id, { nome: e!.nome, pessoas: req.body.itens.length });
      return (await listarEquipes(tx, ctx.igrejaId)).find((x) => x.id === e!.id)!;
    });
    if (!r) return res.code(422).send({ erro: 'membro_invalido', mensagem: 'Alguém da equipe ou o ministério dela não é desta igreja.' });
    return res.code(201).send(r);
  });

  app.put('/igrejas/:igrejaId/equipes/:equipeId', {
    schema: {
      summary: 'Mudar uma equipe fixa (liderança)',
      tags: ['ministério'], operationId: 'alterarEquipe', security: seguranca,
      params: ParamEquipe, body: SalvarEquipe, response: { 200: Equipe, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await equipeValida(tx, ctx.igrejaId, req.body))) return 'invalido' as const;
      const [e] = await tx.update(equipes).set({ nome: req.body.nome, ministerioId: req.body.ministerioId ?? null, itens: req.body.itens })
        .where(eq(equipes.id, req.params.equipeId)).returning();
      if (!e) return null;
      await auditar(tx, ctx, 'alterar', 'equipes', e.id, { nome: e.nome, pessoas: req.body.itens.length });
      return (await listarEquipes(tx, ctx.igrejaId)).find((x) => x.id === e.id)!;
    });
    if (r === 'invalido') return res.code(422).send({ erro: 'membro_invalido', mensagem: 'Alguém da equipe ou o ministério dela não é desta igreja.' });
    if (!r) return res.code(404).send(naoEncontrada);
    return r;
  });

  app.delete('/igrejas/:igrejaId/equipes/:equipeId', {
    schema: {
      summary: 'Apagar uma equipe fixa (liderança)',
      tags: ['ministério'], operationId: 'apagarEquipe', security: seguranca,
      params: ParamEquipe, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const [e] = await tx.delete(equipes).where(eq(equipes.id, req.params.equipeId)).returning();
      if (e) await auditar(tx, ctx, 'apagar', 'equipes', e.id, { nome: e.nome });
      return !!e;
    });
    if (!ok) return res.code(404).send(naoEncontrada);
    return res.code(204).send(null);
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/equipe/:equipeId', {
    schema: {
      summary: 'Escalar a equipe inteira no culto (liderança)',
      description: 'Escala cada pessoa da equipe na função dela. Pula quem já está na escala nessa função e quem marcou que não pode na data.',
      tags: ['ministério'], operationId: 'escalarEquipe', security: seguranca,
      params: ParamEquipe.extend({ cultoId: z.uuid() }), querystring: QueryRascunho, response: { 201: EquipeEscalada, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId));
      const [equipe] = (await listarEquipes(tx, ctx.igrejaId)).filter((e) => e.id === req.params.equipeId);
      if (!c || !equipe) return null;
      const { escalados, pulados } = await escalarEmLote(tx, ctx, c, equipe.itens, { equipe: equipe.nome }, pedido(req.query));
      const culto = (await listarCultos(tx, c.data, c.data, { verContato: true })).find((x) => x.id === c.id)!;
      return { escalados, pulados, culto };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto ou equipe não encontrado.' });
    return res.code(201).send(r);
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/copiar-escala/:deCultoId', {
    schema: {
      summary: 'Copiar a escala de outro encontro (liderança)',
      description: 'Escala as mesmas pessoas nas mesmas funções do outro encontro (sem convidados de fora e sem quem recusou). '
        + 'Pula quem já está na escala nessa função, quem marcou que não pode na data e quem chegou no limite do mês.',
      tags: ['ministério'], operationId: 'copiarEscala', security: seguranca,
      params: z.object({ igrejaId: z.uuid(), cultoId: z.uuid(), deCultoId: z.uuid() }), querystring: QueryRascunho,
      response: { 201: EquipeEscalada, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    if (req.params.cultoId === req.params.deCultoId) {
      return res.code(422).send({ erro: 'mesmo_culto', mensagem: 'Escolha outro encontro para copiar.' });
    }
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId));
      const [de] = await tx.select().from(cultos).where(eq(cultos.id, req.params.deCultoId));
      if (!c || !de) return null;
      const origem = (await listarCultos(tx, de.data, de.data)).find((x) => x.id === de.id)!;
      const itens = origem.escala.flatMap((e) => (e.membroId && e.confirmacao !== 'recusado'
        ? [{ membroId: e.membroId, nome: e.nome, funcao: e.funcao }] : []));
      const { escalados, pulados } = await escalarEmLote(tx, ctx, c, itens, { copiadoDe: de.id }, pedido(req.query));
      const culto = (await listarCultos(tx, c.data, c.data, { verContato: true })).find((x) => x.id === c.id)!;
      return { escalados, pulados, culto };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' });
    return res.code(201).send(r);
  });
};
