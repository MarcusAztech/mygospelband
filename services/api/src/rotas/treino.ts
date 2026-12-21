import { Erro, InstrumentoEnsino, Treino } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { treinoDaMusica } from '../servicos/treino.js';

export const rotasTreino: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/cultos/:cultoId/musicas/:musicaId/treino', {
    schema: {
      summary: 'Treino de uma música do culto',
      description: 'Exercícios para o instrumento, no tom do culto e no BPM e compasso da versão. '
        + 'Os acordes são os mais comuns do tom, não a cifra da música.',
      tags: ['ensino'], operationId: 'verTreino', security: [{ bearer: [] }],
      params: z.object({ igrejaId: z.uuid(), cultoId: z.uuid(), musicaId: z.uuid() }),
      querystring: z.object({ instrumento: InstrumentoEnsino }),
      response: { 200: Treino, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { igrejaId, cultoId, musicaId } = req.params;
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId);
    if (!ctx) return;
    const treino = await comContexto(app.banco, ctx, (tx) => treinoDaMusica(tx, cultoId, musicaId, req.query.instrumento));
    if (!treino) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Esta música não está no repertório deste culto.' });
    return treino;
  });
};
