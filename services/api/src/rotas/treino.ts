import { BatidasCombinadas, CombinarBatida, Erro, InstrumentoEnsino, ListaTreinosFeitos, RegistrarTreino, Treino, TreinoFeito } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import type { Push } from '../servicos/push.js';
import { batidasDaIgreja, combinarBatida } from '../servicos/batidas-combinadas.js';
import { registrarTreino, treinoDaMusica, treinosDaPessoa } from '../servicos/treino.js';

export const rotasTreino: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/cultos/:cultoId/musicas/:musicaId/treino', {
    schema: {
      summary: 'Treino de uma música do culto',
      description: 'Exercícios para o instrumento, no tom do culto e no BPM e compasso da versão. '
        + 'Os acordes vêm da cifra que a igreja salvou, no tom do culto; sem ela, são os mais comuns do tom. '
        + '`aulas` aponta o que a música pede e a pessoa ainda não estudou na trilha. '
        + '`batida` é o id de uma batida ou levada de `/v1/batidas`, para usar no lugar da combinada na igreja; `comum` pede a do compasso.',
      tags: ['ensino'], operationId: 'verTreino', security: [{ bearer: [] }],
      params: z.object({ igrejaId: z.uuid(), cultoId: z.uuid(), musicaId: z.uuid() }),
      querystring: z.object({ instrumento: InstrumentoEnsino, batida: z.string().max(60).optional() }),
      response: { 200: Treino, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { igrejaId, cultoId, musicaId } = req.params;
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId);
    if (!ctx) return;
    const treino = await comContexto(app.banco, ctx, (tx) => treinoDaMusica(tx, ctx, cultoId, musicaId, req.query.instrumento, req.query.batida));
    if (!treino) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Esta música não está no repertório deste culto.' });
    return treino;
  });

  const ParamMusica = z.object({ igrejaId: z.uuid(), musicaId: z.uuid() });

  app.get('/igrejas/:igrejaId/musicas/:musicaId/batidas', {
    schema: {
      summary: 'Batidas que a liderança combinou para a música',
      description: 'Uma por instrumento, no máximo. Valem no treino e na banda de apoio de todos da igreja, até a pessoa escolher outra para si.',
      tags: ['ensino'], operationId: 'verBatidasCombinadas', security: [{ bearer: [] }],
      params: ParamMusica, response: { 200: BatidasCombinadas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return (await comContexto(app.banco, ctx, (tx) => batidasDaIgreja(tx, ctx.igrejaId, req.params.musicaId)))
      ?? res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Música não encontrada.' });
  });

  app.put('/igrejas/:igrejaId/musicas/:musicaId/batidas', {
    schema: {
      summary: 'Combina a batida da música com a banda',
      description: 'Só a liderança. `batidaId` nulo volta para a comum do compasso. Devolve o que ficou combinado em todos os instrumentos. '
        + 'Se mudou, avisa no celular quem está na escala desse instrumento, nos próximos 14 dias, num encontro com a música.',
      tags: ['ensino'], operationId: 'combinarBatida', security: [{ bearer: [] }],
      params: ParamMusica, body: CombinarBatida, response: { 200: BatidasCombinadas, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => combinarBatida(tx, ctx, req.params.musicaId, req.body));
    if (r === 'sem_musica') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Música não encontrada.' });
    if (r === 'sem_batida') return res.code(422).send({ erro: 'batida_desconhecida', mensagem: 'Esta batida não existe para este instrumento.' });
    // Não segura a resposta. O treino aberto pelo aviso já traz a batida nova.
    for (const { para, carga } of r.avisos) void opcoes.push?.avisar([para], carga).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da batida combinada não saiu'));
    return r.combinadas;
  });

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
