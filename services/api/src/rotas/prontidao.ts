import { Erro, MarcarPreparo, Preparo, ProntidaoCulto } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { marcarPreparo, prontidaoDoCulto } from '../servicos/prontidao.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });

export const rotasProntidao: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/cultos/:cultoId/prontidao', {
    schema: {
      summary: 'Prontidão da equipe para o culto',
      description: 'A liderança vê o percentual da equipe, por pessoa e por música. Os demais veem só o próprio preparo. '
        + 'Quem recusou a escala não conta.',
      tags: ['prontidão'], operationId: 'verProntidao', security: seguranca,
      params: ParamIgreja.extend({ cultoId: z.uuid() }),
      response: { 200: ProntidaoCulto, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const prontidao = await comContexto(app.banco, ctx, (tx) => prontidaoDoCulto(tx, ctx, req.params.cultoId));
    if (!prontidao) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return prontidao;
  });

  app.put('/igrejas/:igrejaId/musicas/:musicaId/preparo', {
    schema: {
      summary: 'Marca como eu estou numa música',
      description: 'Cada pessoa marca só o próprio preparo. Vale para todos os cultos com a música e pede revisão depois de 90 dias.',
      tags: ['prontidão'], operationId: 'marcarPreparo', security: seguranca,
      params: ParamIgreja.extend({ musicaId: z.uuid() }), body: MarcarPreparo,
      response: { 200: Preparo, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const preparo = await comContexto(app.banco, ctx, (tx) => marcarPreparo(tx, ctx, req.params.musicaId, req.body.estado));
    if (!preparo) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Música não encontrada.' });
    return preparo;
  });
};
