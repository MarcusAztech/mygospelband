import {
  ConfirmarEscala, CriarCulto, CriarIndisponibilidade, CriarMusicaIgreja, Culto, DefinirRepertorio, Erro,
  Escalar, ListaCultos, ListaIndisponibilidades, ListaMusicas, Musica,
} from '@mgb/contratos';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import {
  auditoria, cultos, escalas, indisponibilidades, membros, musicas, repertorioItens, repertorios,
} from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { listarCultos, listarMusicasDaIgreja } from '../servicos/ministerio.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });
const ParamEscala = ParamIgreja.extend({ escalaId: z.uuid() });
const ParamIndisp = ParamIgreja.extend({ indisponibilidadeId: z.uuid() });
const DIA = 86_400_000;

type Ctx = { igrejaId: string; usuarioId: string };

async function auditar(tx: Transacao, ctx: Ctx, acao: string, entidade: string, entidadeId: string, depois?: unknown) {
  await tx.insert(auditoria).values({
    igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao, entidade, entidadeId, depois: depois ?? null, via: 'api',
  });
}

async function meuMembroId(tx: Transacao, ctx: Ctx): Promise<string> {
  const [m] = await tx.select({ id: membros.id }).from(membros)
    .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, ctx.usuarioId)));
  return m!.id;
}

export const rotasMinisterio: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  // ---------- Cultos ----------

  app.get('/igrejas/:igrejaId/cultos', {
    schema: {
      summary: 'Cultos do período, com escala e repertório',
      description: 'Sem datas, mostra de ontem até daqui a 60 dias.',
      tags: ['ministério'], operationId: 'listarCultos', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ de: z.iso.datetime({ offset: true }).optional(), ate: z.iso.datetime({ offset: true }).optional() }),
      response: { 200: ListaCultos, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const de = req.query.de ? new Date(req.query.de) : new Date(Date.now() - DIA);
    const ate = req.query.ate ? new Date(req.query.ate) : new Date(Date.now() + 60 * DIA);
    return { itens: await comContexto(app.banco, ctx, (tx) => listarCultos(tx, de, ate)) };
  });

  app.post('/igrejas/:igrejaId/cultos', {
    schema: {
      summary: 'Cria um culto ou ensaio (liderança)',
      tags: ['ministério'], operationId: 'criarCulto', security: seguranca,
      params: ParamIgreja, body: CriarCulto,
      response: { 201: Culto, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const culto = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.insert(cultos)
        .values({ igrejaId: ctx.igrejaId, data: new Date(req.body.data), local: req.body.local ?? null }).returning();
      await auditar(tx, ctx, 'criar', 'cultos', c!.id, { data: req.body.data, local: req.body.local });
      return c!;
    });
    return res.code(201).send({ id: culto.id, data: culto.data.toISOString(), local: culto.local, escala: [], repertorio: [] });
  });

  // ---------- Escala ----------

  app.post('/igrejas/:igrejaId/cultos/:cultoId/escala', {
    schema: {
      summary: 'Escala um membro no culto (liderança)',
      description: 'Se o membro marcou indisponibilidade na data, escala mesmo assim e avisa em "indisponivel".',
      tags: ['ministério'], operationId: 'escalar', security: seguranca,
      params: ParamCulto, body: Escalar,
      response: { 201: Culto, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const culto = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId));
      const [m] = await tx.select({ id: membros.id }).from(membros).where(eq(membros.id, req.body.membroId));
      if (!c || !m) return null;
      // Escalar de novo a mesma pessoa na mesma função não duplica (toque repetido no app).
      const [repetida] = await tx.select({ id: escalas.id }).from(escalas).where(and(
        eq(escalas.cultoId, c.id), eq(escalas.membroId, m.id), eq(escalas.funcao, req.body.funcao)));
      if (!repetida) {
        const [e] = await tx.insert(escalas).values({
          igrejaId: ctx.igrejaId, cultoId: c.id, membroId: m.id, funcao: req.body.funcao, tom: req.body.tom ?? null,
        }).returning();
        await auditar(tx, ctx, 'escalar', 'escalas', e!.id, req.body);
      }
      return (await listarCultos(tx, c.data, c.data)).find((x) => x.id === c.id)!;
    });
    if (!culto) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto ou membro não encontrado.' });
    return res.code(201).send(culto);
  });

  app.delete('/igrejas/:igrejaId/escalas/:escalaId', {
    schema: {
      summary: 'Tira um membro da escala (liderança)',
      tags: ['ministério'], operationId: 'desescalar', security: seguranca,
      params: ParamEscala,
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const apagou = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.delete(escalas).where(eq(escalas.id, req.params.escalaId)).returning({ id: escalas.id });
      if (r.length) await auditar(tx, ctx, 'desescalar', 'escalas', req.params.escalaId);
      return r.length > 0;
    });
    if (!apagou) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Escala não encontrada.' });
    return res.code(204).send(null);
  });

  app.post('/igrejas/:igrejaId/escalas/:escalaId/confirmacao', {
    schema: {
      summary: 'O próprio músico confirma ou recusa a escala',
      tags: ['ministério'], operationId: 'confirmarEscala', security: seguranca,
      params: ParamEscala, body: ConfirmarEscala,
      response: { 200: z.object({ confirmacao: z.enum(['confirmado', 'recusado']) }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      const r = await tx.update(escalas).set({ confirmacao: req.body.confirmacao })
        .where(and(eq(escalas.id, req.params.escalaId), eq(escalas.membroId, membroId)))
        .returning({ id: escalas.id });
      if (r.length) await auditar(tx, ctx, req.body.confirmacao, 'escalas', req.params.escalaId);
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa escala não é sua ou não existe.' });
    return { confirmacao: req.body.confirmacao };
  });

  // ---------- Repertório ----------

  app.put('/igrejas/:igrejaId/cultos/:cultoId/repertorio', {
    schema: {
      summary: 'Define o repertório do culto, na ordem (liderança)',
      description: 'Substitui a lista inteira. Aceita músicas do catálogo público e da igreja.',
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
      const ids = [...new Set(req.body.itens.map((i) => i.musicaId))];
      // O RLS só devolve músicas que a igreja enxerga; as de outra igreja somem aqui.
      const visiveis = ids.length === 0 ? [] : await tx.select({ id: musicas.id }).from(musicas).where(inArray(musicas.id, ids));
      if (visiveis.length !== ids.length) return 'musica' as const;

      let [rep] = await tx.select().from(repertorios).where(eq(repertorios.cultoId, c.id));
      if (!rep) {
        [rep] = await tx.insert(repertorios)
          .values({ igrejaId: ctx.igrejaId, cultoId: c.id, nome: `Culto ${c.data.toISOString().slice(0, 10)}` }).returning();
      }
      await tx.delete(repertorioItens).where(eq(repertorioItens.repertorioId, rep!.id));
      if (req.body.itens.length) {
        await tx.insert(repertorioItens).values(req.body.itens.map((i, n) => ({
          igrejaId: ctx.igrejaId, repertorioId: rep!.id, musicaId: i.musicaId, tom: i.tom ?? null, ordem: n + 1,
        })));
      }
      await auditar(tx, ctx, 'definir_repertorio', 'repertorios', rep!.id, req.body);
      return (await listarCultos(tx, c.data, c.data)).find((x) => x.id === c.id)!;
    });
    if (resultado === 'culto') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    if (resultado === 'musica') {
      return res.code(422).send({ erro: 'musica_invalida', mensagem: 'Alguma música não existe no catálogo da igreja.' });
    }
    return resultado;
  });

  // ---------- Músicas da igreja ----------

  app.get('/igrejas/:igrejaId/musicas', {
    schema: {
      summary: 'Catálogo que a igreja enxerga: público mais o da igreja',
      tags: ['músicas'], operationId: 'listarMusicasDaIgreja', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ limite: z.coerce.number().int().min(1).max(200).default(100) }),
      response: { 200: ListaMusicas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarMusicasDaIgreja(tx, ctx.igrejaId, req.query.limite)) };
  });

  app.post('/igrejas/:igrejaId/musicas', {
    schema: {
      summary: 'Cadastra uma música no banco "Da igreja" (qualquer membro)',
      description: 'A origem é obrigatória: diz de onde veio a música e quem liberou.',
      tags: ['músicas'], operationId: 'criarMusicaDaIgreja', security: seguranca,
      params: ParamIgreja, body: CriarMusicaIgreja,
      response: { 201: Musica, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const m = await comContexto(app.banco, ctx, async (tx) => {
      const [linha] = await tx.insert(musicas).values({
        igrejaId: ctx.igrejaId, camada: 'igreja', titulo: req.body.titulo, autores: req.body.autores,
        tomOriginal: req.body.tomOriginal ?? null, bpm: req.body.bpm ?? null, origemDeclarada: req.body.origemDeclarada,
      }).returning();
      await auditar(tx, ctx, 'criar', 'musicas', linha!.id, req.body);
      return linha!;
    });
    return res.code(201).send({
      id: m.id, titulo: m.titulo, autores: m.autores, camada: m.camada, tomOriginal: m.tomOriginal, bpm: m.bpm,
    });
  });

  // ---------- Indisponibilidade (de cada um) ----------

  app.get('/igrejas/:igrejaId/indisponibilidades', {
    schema: {
      summary: 'Minhas indisponibilidades nesta igreja',
      tags: ['ministério'], operationId: 'listarIndisponibilidades', security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaIndisponibilidades, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      return tx.select().from(indisponibilidades).where(eq(indisponibilidades.membroId, membroId))
        .orderBy(asc(indisponibilidades.inicio));
    });
    return { itens: itens.map((i) => ({ id: i.id, inicio: i.inicio.toISOString(), fim: i.fim.toISOString() })) };
  });

  app.post('/igrejas/:igrejaId/indisponibilidades', {
    schema: {
      summary: 'Marca um período em que não posso tocar',
      tags: ['ministério'], operationId: 'criarIndisponibilidade', security: seguranca,
      params: ParamIgreja, body: CriarIndisponibilidade,
      response: { 201: z.object({ id: z.uuid(), inicio: z.string(), fim: z.string() }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const i = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      const [linha] = await tx.insert(indisponibilidades).values({
        igrejaId: ctx.igrejaId, membroId, inicio: new Date(req.body.inicio), fim: new Date(req.body.fim),
      }).returning();
      await auditar(tx, ctx, 'criar', 'indisponibilidades', linha!.id, req.body);
      return linha!;
    });
    return res.code(201).send({ id: i.id, inicio: i.inicio.toISOString(), fim: i.fim.toISOString() });
  });

  app.delete('/igrejas/:igrejaId/indisponibilidades/:indisponibilidadeId', {
    schema: {
      summary: 'Apaga uma indisponibilidade minha',
      tags: ['ministério'], operationId: 'apagarIndisponibilidade', security: seguranca,
      params: ParamIndisp,
      response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      const r = await tx.delete(indisponibilidades)
        .where(and(eq(indisponibilidades.id, req.params.indisponibilidadeId), eq(indisponibilidades.membroId, membroId)))
        .returning({ id: indisponibilidades.id });
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Indisponibilidade não encontrada.' });
    return res.code(204).send(null);
  });
};
