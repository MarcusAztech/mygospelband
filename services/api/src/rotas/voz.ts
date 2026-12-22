import { DefinirMelodia, Erro, MinhaVoz, TonsPorVoz } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { definirMelodia, definirVoz, minhaVoz, tonsPorVoz } from '../servicos/voz.js';

const seguranca = [{ bearer: [] }];
const ParamVersao = z.object({ igrejaId: z.uuid(), musicaId: z.uuid(), versaoId: z.uuid() });
const semVersao = { erro: 'nao_encontrado', mensagem: 'Versão não encontrada.' };

export const rotasVoz: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/eu/voz', {
    schema: {
      summary: 'A minha extensão de voz', description: 'Só a própria pessoa vê as notas.',
      tags: ['ensino'], operationId: 'verMinhaVoz', security: seguranca, response: { 200: MinhaVoz, 401: Erro },
    },
  }, async (req) => ({ voz: await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) => minhaVoz(tx, req.usuarioId!)) }));

  app.put('/eu/voz', {
    schema: {
      summary: 'Guarda ou apaga a minha extensão de voz',
      description: 'Nota mais grave e mais aguda, em números MIDI. Com ela, quem é da mesma igreja vê o tom sugerido para mim em cada música, nunca as notas. Envie null para apagar.',
      tags: ['ensino'], operationId: 'definirMinhaVoz', security: seguranca,
      body: MinhaVoz, response: { 200: MinhaVoz, 400: Erro, 401: Erro },
    },
  }, async (req) => {
    await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) => definirVoz(tx, req.usuarioId!, req.body.voz));
    return req.body;
  });

  app.get('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/tons-por-voz', {
    schema: {
      summary: 'O tom sugerido da versão para cada pessoa que mediu a voz',
      description: 'Depende da nota mais grave e da mais aguda da melodia. O tom é o mais perto do original em que a melodia cabe com folga na voz.',
      tags: ['músicas'], operationId: 'verTonsPorVoz', security: seguranca,
      params: ParamVersao, response: { 200: TonsPorVoz, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { igrejaId, musicaId, versaoId } = req.params;
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId);
    if (!ctx) return;
    return (await comContexto(app.banco, ctx, (tx) => tonsPorVoz(tx, igrejaId, musicaId, versaoId))) ?? res.code(404).send(semVersao);
  });

  app.put('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/melodia', {
    schema: {
      summary: 'Diz a nota mais grave e a mais aguda da melodia (qualquer membro)',
      description: 'Em números MIDI, com o tom em que foram dadas. Envie null para apagar.',
      tags: ['músicas'], operationId: 'definirMelodia', security: seguranca,
      params: ParamVersao, body: DefinirMelodia, response: { 200: DefinirMelodia, 400: Erro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { igrejaId, musicaId, versaoId } = req.params;
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId);
    if (!ctx) return;
    const mudou = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await definirMelodia(tx, igrejaId, musicaId, versaoId, req.body.melodia))) return false;
      await auditar(tx, ctx, 'alterar', 'musica_versoes', versaoId, req.body);
      return true;
    });
    return mudou ? req.body : res.code(404).send(semVersao);
  });
};
