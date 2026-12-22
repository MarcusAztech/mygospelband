import { AulaIndicada, AulasIndicadas, Erro, IndicarAula, MAX_AULAS_INDICADAS, MinhasAulasIndicadas, motivoDaIndicacao } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { indicadasDoMembro, indicarAula, minhasAulasIndicadas, retirarIndicacao } from '../servicos/aulas-indicadas.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamMembro = ParamIgreja.extend({ membroId: z.uuid() });
const RECUSAS = {
  sem_membro: [404, 'nao_encontrado', 'Essa pessoa não é desta igreja.'],
  sem_aula: [422, 'aula_nao_encontrada', 'Essa aula não existe.'],
  ja_indicada: [409, 'ja_indicada', 'Essa aula já está indicada e ainda não foi feita.'],
  demais: [422, 'indicacoes_demais', `Uma pessoa tem no máximo ${MAX_AULAS_INDICADAS} aulas indicadas em aberto. Retire uma antes.`],
} as const;

/** Aulas que a liderança indica a alguém da igreja. Quem indica só fica sabendo se foi feita, nunca a nota. */
export const rotasAulasIndicadas: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/eu/aulas-indicadas', {
    schema: {
      summary: 'Aulas que a liderança me indicou e eu ainda não fiz',
      description: 'Junta as minhas igrejas. A indicação sai da lista quando eu passo na aula depois do pedido.',
      tags: ['ensino'], operationId: 'listarMinhasAulasIndicadas', security: seguranca, response: { 200: MinhasAulasIndicadas, 401: Erro },
    },
  }, async (req) => minhasAulasIndicadas(app.banco, req.usuarioId!));

  app.get('/igrejas/:igrejaId/membros/:membroId/aulas-indicadas', {
    schema: {
      summary: 'Aulas indicadas a uma pessoa (liderança)',
      description: 'As que faltam vêm primeiro. `feitaEm` diz quando a pessoa passou na aula depois do pedido; a nota nunca vai.',
      tags: ['ensino'], operationId: 'listarAulasIndicadas', security: seguranca,
      params: ParamMembro, response: { 200: AulasIndicadas, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => indicadasDoMembro(tx, { membroId: req.params.membroId })) };
  });

  app.post('/igrejas/:igrejaId/membros/:membroId/aulas-indicadas', {
    schema: {
      summary: 'Indicar uma aula a uma pessoa (liderança)',
      description: 'A aula vai para a frente do treino de hoje da pessoa, com o recado, e ela recebe um aviso no celular (se ligou as notificações).',
      tags: ['ensino'], operationId: 'indicarAula', security: seguranca,
      params: ParamMembro, body: IndicarAula, response: { 201: AulaIndicada, 400: Erro, 401: Erro, 403: Erro, 404: Erro, 409: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => indicarAula(tx, ctx, req.params.membroId, req.body));
    if (typeof r === 'string') {
      const [codigo, erro, mensagem] = RECUSAS[r];
      return res.code(codigo).send({ erro, mensagem });
    }
    if (r.para !== ctx.usuarioId) {
      void opcoes.push?.avisar([r.para], {
        titulo: 'Uma aula para você', corpo: `${r.indicada.titulo}. ${motivoDaIndicacao(r.indicada)}`,
        url: `/aula/${r.indicada.aulaId}`, etiqueta: `aula-indicada-${r.indicada.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da aula indicada não saiu'));
    }
    return res.code(201).send(r.indicada);
  });

  app.delete('/igrejas/:igrejaId/aulas-indicadas/:id', {
    schema: {
      summary: 'Retirar uma indicação de aula (liderança)', tags: ['ensino'], operationId: 'retirarAulaIndicada', security: seguranca,
      params: ParamIgreja.extend({ id: z.uuid() }), response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const foi = await comContexto(app.banco, ctx, (tx) => retirarIndicacao(tx, ctx, req.params.id));
    return foi ? res.code(204).send(null) : res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa indicação não existe mais.' });
  });
};
