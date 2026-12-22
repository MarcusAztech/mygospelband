import { Erro, InstrumentoEnsino, ListaTreinosFeitos, RegistrarTreino, Treino, TreinoFeito } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { registrarTreino, treinoDaMusica, treinosDaPessoa } from '../servicos/treino.js';

export const rotasTreino: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/cultos/:cultoId/musicas/:musicaId/treino', {
    schema: {
      summary: 'Treino de uma música do culto',
      description: 'Exercícios para o instrumento, no tom do culto e no BPM e compasso da versão. '
        + 'Os acordes vêm da cifra que a igreja salvou, no tom do culto; sem ela, são os mais comuns do tom. '
        + '`aulas` aponta o que a música pede e a pessoa ainda não estudou na trilha. '
        + '`batida` é o id de uma batida ou levada de `/v1/batidas`, para usar no lugar da comum.',
      tags: ['ensino'], operationId: 'verTreino', security: [{ bearer: [] }],
      params: z.object({ igrejaId: z.uuid(), cultoId: z.uuid(), musicaId: z.uuid() }),
      querystring: z.object({ instrumento: InstrumentoEnsino, batida: z.string().max(60).optional() }),
      response: { 200: Treino, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { igrejaId, cultoId, musicaId } = req.params;
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId);
    if (!ctx) return;
    const treino = await comContexto(app.banco, ctx, (tx) => treinoDaMusica(tx, ctx.usuarioId, cultoId, musicaId, req.query.instrumento, req.query.batida));
    if (!treino) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Esta música não está no repertório deste culto.' });
    return treino;
  });

  const ParamMusica = z.object({ igrejaId: z.uuid(), musicaId: z.uuid() });

  app.get('/igrejas/:igrejaId/musicas/:musicaId/treinos', {
    schema: {
      summary: 'Meus treinos de uma música',
      description: 'Do mais novo para o mais antigo, até 100. Cada pessoa vê só os próprios; a liderança também não vê os dos outros.',
      tags: ['ensino'], operationId: 'listarTreinos', security: [{ bearer: [] }],
      params: ParamMusica, response: { 200: ListaTreinosFeitos, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => treinosDaPessoa(tx, ctx, req.params.musicaId)) };
  });

  app.post('/igrejas/:igrejaId/musicas/:musicaId/treinos', {
    schema: {
      summary: 'Guarda um treino terminado',
      tags: ['ensino'], operationId: 'registrarTreino', security: [{ bearer: [] }],
      params: ParamMusica, body: RegistrarTreino, response: { 201: TreinoFeito, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const { igrejaId, usuarioId } = ctx;
    const feito = await comContexto(app.banco, ctx, (tx) => registrarTreino(tx, { igrejaId, usuarioId }, req.params.musicaId, req.body));
    if (!feito) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Música não encontrada.' });
    return res.code(201).send(feito);
  });
};
