import { DarRetorno, Erro, ListaSemRetorno, MeuRetorno, montarRelatorioEncontros, RelatorioEncontros, RetornosDoEncontro } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { meuRetorno, notasDoPeriodo, retornosDoEncontro, salvarRetorno, semRetorno } from '../servicos/retornos.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });
const naoEncontrado = { erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' };
const vazio = (t: string | null | undefined) => (t && t.trim() ? t.trim() : null);

/** "Como foi o encontro": quem tocou dá uma nota e conta o que funcionou e o que melhorar; a liderança vê o resumo. */
export const rotasRetornos: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/cultos/:cultoId/retorno', {
    schema: {
      summary: 'Meu "como foi" deste encontro', tags: ['ministério'], operationId: 'verMeuRetorno', security: seguranca,
      params: ParamCulto, response: { 200: MeuRetorno, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => meuRetorno(tx, req.params.cultoId, { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) }));
    if (!r) return res.code(404).send(naoEncontrado);
    return r;
  });

  app.put('/igrejas/:igrejaId/cultos/:cultoId/retorno', {
    schema: {
      summary: 'Contar como foi o encontro',
      description: 'Quem esteve na escala (ou a liderança), depois que o encontro começou e até 14 dias. Mandar de novo troca o que estava.',
      tags: ['ministério'], operationId: 'darRetorno', security: seguranca,
      params: ParamCulto, body: DarRetorno, response: { 200: MeuRetorno, 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const dados = { nota: req.body.nota, funcionou: vazio(req.body.funcionou), melhorar: vazio(req.body.melhorar) };
    const r = await comContexto(app.banco, ctx, (tx) => salvarRetorno(tx, ctx, req.params.cultoId, eu.lideranca, dados));
    if (!r) return res.code(404).send(naoEncontrado);
    if ('erro' in r) return res.code(409).send({ erro: 'fora_da_janela', mensagem: r.erro });
    return r;
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/retornos', {
    schema: {
      summary: 'Como foi o encontro, segundo quem tocou (liderança)', tags: ['ministério'], operationId: 'listarRetornos', security: seguranca,
      params: ParamCulto, response: { 200: RetornosDoEncontro, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => retornosDoEncontro(tx, req.params.cultoId));
    if (!r) return res.code(404).send(naoEncontrado);
    return r;
  });

  app.get('/igrejas/:igrejaId/relatorio-encontros', {
    schema: {
      summary: 'Como foram os encontros no período, segundo quem tocou (liderança)',
      description: 'Média geral e por mês das notas (1 a 3), quantos da escala responderam e cada encontro com até 3 "o que melhorar". '
        + 'Conta só encontros que já começaram.',
      tags: ['ministério'], operationId: 'relatorioEncontros', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ dias: z.coerce.number().int().min(7).max(365).default(90), ministerioId: z.uuid().optional() }),
      response: { 200: RelatorioEncontros, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const agora = new Date();
    const itens = await comContexto(app.banco, ctx, (tx) => notasDoPeriodo(tx, new Date(agora.getTime() - req.query.dias * 86_400_000), agora, req.query.ministerioId));
    return montarRelatorioEncontros(itens);
  });

  app.get('/igrejas/:igrejaId/eu/sem-retorno', {
    schema: {
      summary: 'Encontros recentes em que toquei e ainda não contei como foi', tags: ['ministério'], operationId: 'listarSemRetorno', security: seguranca,
      params: ParamIgreja, response: { 200: ListaSemRetorno, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => semRetorno(tx, ctx.usuarioId)) };
  });
};
