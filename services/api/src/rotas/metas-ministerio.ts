import { CriarMeta, Erro, ListaMetasMinisterio, MAX_METAS_MINISTERIO, MetaMinisterio, MudarMeta } from '@mgb/contratos';
import { and, count, eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { ministerioMetas } from '../db/esquema/index.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { acessoAoMinisterio, lerMeta, listarMetas, quemAvisarDaMeta } from '../servicos/metas-ministerio.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamMinisterio = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const ParamMeta = ParamMinisterio.extend({ metaId: z.uuid() });
const semMinisterio = { erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' };
const semMeta = { erro: 'nao_encontrado', mensagem: 'Meta não encontrada.' };
const soLideranca = { erro: 'sem_permissao', mensagem: 'Só a liderança mexe nas metas do ministério.' };

/** Metas do ministério: a liderança cria e avança; quem é do ministério acompanha. Ao cumprir, o ministério recebe aviso. */
export const rotasMetasMinisterio: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/metas', {
    schema: {
      summary: 'Metas do ministério',
      description: 'As em andamento primeiro (prazo mais perto antes), depois as cumpridas. Para quem é do ministério ou da liderança.',
      tags: ['ministério'], operationId: 'listarMetasMinisterio', security: seguranca,
      params: ParamMinisterio, response: { 200: ListaMetasMinisterio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => listarMetas(tx, req.params.ministerioId));
    return r ?? res.code(404).send(semMinisterio);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/metas', {
    schema: {
      summary: 'Criar uma meta para o ministério (liderança)',
      description: `Título, quantos passos (1 a 1000) e prazo opcional. Até ${MAX_METAS_MINISTERIO} metas por ministério.`,
      tags: ['ministério'], operationId: 'criarMetaMinisterio', security: seguranca,
      params: ParamMinisterio, body: CriarMeta, response: { 201: MetaMinisterio, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const a = await acessoAoMinisterio(tx, req.params.ministerioId);
      if (!a.existe || !(a.dele || a.lideranca)) return 'nao' as const;
      if (!a.lideranca) return 'proibido' as const;
      const [n] = await tx.select({ n: count() }).from(ministerioMetas).where(eq(ministerioMetas.ministerioId, req.params.ministerioId));
      if ((n?.n ?? 0) >= MAX_METAS_MINISTERIO) return 'cheio' as const;
      const [m] = await tx.insert(ministerioMetas).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, titulo: req.body.titulo, total: req.body.total,
        prazo: req.body.prazo, criadoPor: ctx.usuarioId,
      }).returning({ id: ministerioMetas.id });
      return (await lerMeta(tx, m!.id))!;
    });
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    if (r === 'cheio') return res.code(409).send({ erro: 'muitas_metas', mensagem: `Cada ministério guarda até ${MAX_METAS_MINISTERIO} metas. Apague uma antiga.` });
    return res.code(201).send(r);
  });

  app.patch('/igrejas/:igrejaId/ministerios/:ministerioId/metas/:metaId', {
    schema: {
      summary: 'Mudar ou avançar uma meta (liderança)',
      description: 'Muda título, total, prazo ou quantos passos já foram feitos. Ao chegar no total, a meta fica cumprida e o ministério recebe aviso no celular; abaixo do total, volta a ficar em andamento.',
      tags: ['ministério'], operationId: 'mudarMetaMinisterio', security: seguranca,
      params: ParamMeta, body: MudarMeta, response: { 200: MetaMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const antes = await lerMeta(tx, req.params.metaId);
      if (!antes || antes.ministerioId !== req.params.ministerioId) return 'nao' as const;
      const a = await acessoAoMinisterio(tx, req.params.ministerioId);
      if (!a.lideranca) return 'proibido' as const;
      const total = req.body.total ?? antes.total;
      const feitos = Math.min(req.body.feitos ?? antes.feitos, total);
      const cumpriu = feitos >= total;
      await tx.update(ministerioMetas).set({
        titulo: req.body.titulo ?? antes.titulo, total, feitos,
        prazo: req.body.prazo === undefined ? antes.prazo : req.body.prazo,
        concluidaEm: cumpriu ? (antes.concluidaEm ? new Date(antes.concluidaEm) : new Date()) : null,
      }).where(and(eq(ministerioMetas.id, antes.id), eq(ministerioMetas.ministerioId, req.params.ministerioId)));
      const depois = (await lerMeta(tx, antes.id))!;
      const avisar = cumpriu && !antes.concluidaEm ? await quemAvisarDaMeta(tx, req.params.ministerioId) : [];
      return { meta: depois, avisar, ministerio: a.nome ?? 'ministério' };
    });
    if (r === 'nao') return res.code(404).send(semMeta);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    if (opcoes.push && r.avisar.length) {
      void opcoes.push.avisar(r.avisar, {
        titulo: `🎯 Meta cumprida no ${r.ministerio}`, corpo: r.meta.titulo, escrito: true,
        url: `/ministerio/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}&aba=recursos`, etiqueta: `meta-${r.meta.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da meta cumprida não saiu'));
    }
    return r.meta;
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/metas/:metaId', {
    schema: {
      summary: 'Apagar uma meta (liderança)',
      tags: ['ministério'], operationId: 'apagarMetaMinisterio', security: seguranca,
      params: ParamMeta, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const apagadas = await comContexto(app.banco, ctx, (tx) => tx.delete(ministerioMetas)
      .where(and(eq(ministerioMetas.id, req.params.metaId), eq(ministerioMetas.ministerioId, req.params.ministerioId)))
      .returning({ id: ministerioMetas.id }));
    if (!apagadas.length) return res.code(404).send(semMeta);
    return res.code(204).send(null);
  });
};
