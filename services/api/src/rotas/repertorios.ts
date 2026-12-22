import { Culto, DefinirRepertorio, Erro, ListaRepertorios, Repertorio, SalvarRepertorio } from '@mgb/contratos';
import { and, eq, isNull } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos, repertorios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarCultos } from '../servicos/ministerio.js';
import { gravarItens, itensValidos, listarRepertorios } from '../servicos/repertorios.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });
const ParamRepertorio = ParamIgreja.extend({ repertorioId: z.uuid() });
const itemInvalido = { erro: 'musica_invalida', mensagem: 'Alguma música, versão ou pessoa da lista não é da igreja. Atualize a página e tente de novo.' };
const semRepertorio = { erro: 'nao_encontrado', mensagem: 'Repertório pronto não encontrado.' };

export const rotasRepertorios: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.put('/igrejas/:igrejaId/cultos/:cultoId/repertorio', {
    schema: {
      summary: 'Define o repertório do culto, na ordem (liderança)',
      description: 'Substitui a lista inteira. Aceita músicas do catálogo público e da igreja, com a versão de cada uma.',
      tags: ['ministério'], operationId: 'definirRepertorio', security: seguranca,
      params: ParamCulto, body: DefinirRepertorio,
      response: { 200: Culto, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const resultado = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId));
      if (!c) return 'culto' as const;
      if (!(await itensValidos(tx, req.body.itens))) return 'musica' as const;
      let [rep] = await tx.select().from(repertorios).where(eq(repertorios.cultoId, c.id));
      if (!rep) {
        [rep] = await tx.insert(repertorios)
          .values({ igrejaId: ctx.igrejaId, cultoId: c.id, nome: `Culto ${c.data.toISOString().slice(0, 10)}` }).returning();
      }
      await gravarItens(tx, ctx.igrejaId, rep!.id, req.body.itens);
      await auditar(tx, ctx, 'definir_repertorio', 'repertorios', rep!.id, req.body);
      return (await listarCultos(tx, c.data, c.data)).find((x) => x.id === c.id)!;
    });
    if (resultado === 'culto') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    if (resultado === 'musica') return res.code(422).send(itemInvalido);
    return resultado;
  });

  // ---------- Repertórios prontos ----------

  app.get('/igrejas/:igrejaId/repertorios', {
    schema: {
      summary: 'Repertórios prontos e os já usados em cultos',
      description: 'Os prontos têm cultoId nulo. Qualquer um serve de ponto de partida para outro culto.',
      tags: ['ministério'], operationId: 'listarRepertorios', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ limite: z.coerce.number().int().min(1).max(100).default(50) }),
      response: { 200: ListaRepertorios, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarRepertorios(tx, req.query.limite)) };
  });

  app.post('/igrejas/:igrejaId/repertorios', {
    schema: {
      summary: 'Salva um repertório pronto (liderança)',
      tags: ['ministério'], operationId: 'criarRepertorio', security: seguranca,
      params: ParamIgreja, body: SalvarRepertorio,
      response: { 201: Repertorio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await itensValidos(tx, req.body.itens))) return null;
      const [rep] = await tx.insert(repertorios).values({ igrejaId: ctx.igrejaId, nome: req.body.nome }).returning();
      await gravarItens(tx, ctx.igrejaId, rep!.id, req.body.itens);
      await auditar(tx, ctx, 'criar', 'repertorios', rep!.id, req.body);
      return (await listarRepertorios(tx, 1, rep!.id))[0]!;
    });
    return r ? res.code(201).send(r) : res.code(422).send(itemInvalido);
  });

  app.put('/igrejas/:igrejaId/repertorios/:repertorioId', {
    schema: {
      summary: 'Altera um repertório pronto (liderança)',
      description: 'O repertório de um culto muda pela rota do culto.',
      tags: ['ministério'], operationId: 'alterarRepertorio', security: seguranca,
      params: ParamRepertorio, body: SalvarRepertorio,
      response: { 200: Repertorio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const { repertorioId } = req.params;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await itensValidos(tx, req.body.itens))) return 'item' as const;
      const mudou = await tx.update(repertorios).set({ nome: req.body.nome })
        .where(and(eq(repertorios.id, repertorioId), isNull(repertorios.cultoId))).returning({ id: repertorios.id });
      if (!mudou.length) return null;
      await gravarItens(tx, ctx.igrejaId, repertorioId, req.body.itens);
      await auditar(tx, ctx, 'alterar', 'repertorios', repertorioId, req.body);
      return (await listarRepertorios(tx, 1, repertorioId))[0]!;
    });
    if (r === 'item') return res.code(422).send(itemInvalido);
    return r ?? res.code(404).send(semRepertorio);
  });

  app.delete('/igrejas/:igrejaId/repertorios/:repertorioId', {
    schema: {
      summary: 'Apaga um repertório pronto (liderança)',
      tags: ['ministério'], operationId: 'apagarRepertorio', security: seguranca,
      params: ParamRepertorio, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.delete(repertorios)
        .where(and(eq(repertorios.id, req.params.repertorioId), isNull(repertorios.cultoId))).returning({ nome: repertorios.nome });
      if (r.length) await auditar(tx, ctx, 'apagar', 'repertorios', req.params.repertorioId, r[0]);
      return r.length > 0;
    });
    return ok ? res.code(204).send(null) : res.code(404).send(semRepertorio);
  });
};
