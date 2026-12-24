import { Agradecer, Erro, ListaObrigados, Obrigado, ObrigadosParaMim } from '@mgb/contratos';
import { and, count, eq, gt, isNull, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos, ministerioObrigados } from '../db/esquema/index.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { acessoAoMinisterio } from '../servicos/metas-ministerio.js';
import { lerObrigado, listarObrigados, obrigadosParaMim } from '../servicos/obrigados.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamMinisterio = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const semMinisterio = { erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' };
const MAX_POR_DIA = 20;

/** "Obrigado" a quem serviu: quem é do ministério agradece outra pessoa dele; quem recebe ganha aviso no celular. */
export const rotasObrigados: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/obrigados', {
    schema: {
      summary: 'Obrigados do ministério',
      description: 'Os "obrigado" que as pessoas do ministério mandaram umas às outras nos últimos 60 dias, mais novos antes (até 50). Para quem é do ministério ou da liderança.',
      tags: ['ministério'], operationId: 'listarObrigados', security: seguranca,
      params: ParamMinisterio, response: { 200: ListaObrigados, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => listarObrigados(tx, req.params.ministerioId));
    return r ?? res.code(404).send(semMinisterio);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/obrigados', {
    schema: {
      summary: 'Agradecer alguém do ministério',
      description: `Para outra pessoa do ministério (ou quem o lidera), com um recado curto e, se quiser, o encontro. Quem recebe ganha aviso no celular. Até ${MAX_POR_DIA} por dia.`,
      tags: ['ministério'], operationId: 'agradecer', security: seguranca,
      params: ParamMinisterio, body: Agradecer, response: { 201: Obrigado, 401: Erro, 404: Erro, 409: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    if (req.body.paraUsuarioId === ctx.usuarioId) return res.code(422).send({ erro: 'para_si', mensagem: 'Agradeça outra pessoa. 🙂' });
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const a = await acessoAoMinisterio(tx, req.params.ministerioId);
      if (!a.existe || !(a.dele || a.lideranca)) return 'nao' as const;
      const { rows: [alvo] } = await tx.execute<{ ok: boolean }>(sql`SELECT
        EXISTS (SELECT 1 FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id WHERE mm.ministerio_id = ${req.params.ministerioId} AND m.usuario_id = ${req.body.paraUsuarioId})
        OR EXISTS (SELECT 1 FROM ministerios WHERE id = ${req.params.ministerioId} AND lider_id = ${req.body.paraUsuarioId}) AS ok`);
      if (!alvo?.ok) return 'fora' as const;
      if (req.body.cultoId) {
        const [c] = await tx.select({ m: cultos.ministerioId }).from(cultos).where(eq(cultos.id, req.body.cultoId));
        if (!c) return 'fora' as const;
      }
      const [n] = await tx.select({ n: count() }).from(ministerioObrigados)
        .where(and(eq(ministerioObrigados.deId, ctx.usuarioId), gt(ministerioObrigados.criadoEm, sql`now() - interval '1 day'`)));
      if ((n?.n ?? 0) >= MAX_POR_DIA) return 'cheio' as const;
      const [o] = await tx.insert(ministerioObrigados).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, deId: ctx.usuarioId, paraId: req.body.paraUsuarioId,
        cultoId: req.body.cultoId ?? null, texto: req.body.texto,
      }).returning({ id: ministerioObrigados.id });
      return { obrigado: (await lerObrigado(tx, o!.id))!, ministerio: a.nome ?? 'ministério' };
    });
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'fora') return res.code(422).send({ erro: 'fora_do_ministerio', mensagem: 'Essa pessoa (ou esse encontro) não é deste ministério.' });
    if (r === 'cheio') return res.code(409).send({ erro: 'muitos_obrigados', mensagem: `Até ${MAX_POR_DIA} obrigados por dia. Amanhã tem mais!` });
    if (opcoes.push) {
      void opcoes.push.avisar([req.body.paraUsuarioId], {
        titulo: `💛 ${r.obrigado.de ?? 'Alguém'} agradeceu você`, corpo: r.obrigado.texto, escrito: true,
        url: `/ministerio/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}&aba=juntos`, etiqueta: `obrigado-${r.obrigado.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push do obrigado não saiu'));
    }
    return res.code(201).send(r.obrigado);
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/obrigados/:obrigadoId', {
    schema: {
      summary: 'Apagar um obrigado',
      description: 'Quem escreveu ou a liderança.',
      tags: ['ministério'], operationId: 'apagarObrigado', security: seguranca,
      params: ParamMinisterio.extend({ obrigadoId: z.uuid() }), response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const apagados = await comContexto(app.banco, ctx, (tx) => tx.delete(ministerioObrigados)
      .where(and(eq(ministerioObrigados.id, req.params.obrigadoId), eq(ministerioObrigados.ministerioId, req.params.ministerioId)))
      .returning({ id: ministerioObrigados.id }));
    if (!apagados.length) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Obrigado não encontrado.' });
    return res.code(204).send(null);
  });

  app.get('/igrejas/:igrejaId/eu/obrigados', {
    schema: {
      summary: 'Obrigados que recebi',
      description: 'Para o Hoje: os "obrigado" que a pessoa recebeu nos últimos 30 dias, em todos os ministérios da igreja, e quantos ainda não viu.',
      tags: ['ministério'], operationId: 'obrigadosParaMim', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: ObrigadosParaMim, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => obrigadosParaMim(tx));
  });

  app.put('/igrejas/:igrejaId/eu/obrigados/vistos', {
    schema: {
      summary: 'Marcar como vistos os obrigados que recebi',
      tags: ['ministério'], operationId: 'obrigadosVistos', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    await comContexto(app.banco, ctx, (tx) => tx.update(ministerioObrigados).set({ vistoEm: new Date() })
      .where(and(eq(ministerioObrigados.paraId, ctx.usuarioId), isNull(ministerioObrigados.vistoEm))));
    return res.code(204).send(null);
  });
};
