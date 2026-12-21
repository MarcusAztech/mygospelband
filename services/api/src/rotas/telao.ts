import { ComandarTelao, Erro, EstadoTelao } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos } from '../db/esquema/index.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { Teloes } from '../servicos/telao.js';

const seguranca = [{ bearer: [] }];
const Param = z.object({ igrejaId: z.uuid(), cultoId: z.uuid() });

export const rotasTelao: FastifyPluginAsyncZod<{ esperaMs?: number }> = async (app, opcoes) => {
  const teloes = new Teloes(opcoes.esperaMs);
  app.addHook('preClose', async () => teloes.fechar());
  app.addHook('onRequest', app.exigirLogin);

  /** Membro da igreja e culto dela. Já responde quando não pode. */
  const podeUsar = async (req: FastifyRequest, res: FastifyReply, { igrejaId, cultoId }: z.infer<typeof Param>) => {
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId);
    if (!ctx) return false;
    const achou = await comContexto(app.banco, ctx, (tx) => tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, cultoId)));
    if (achou.length > 0) return true;
    await res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return false;
  };

  app.put('/igrejas/:igrejaId/cultos/:cultoId/telao', {
    schema: {
      summary: 'Manda uma tela para o projetor do culto (qualquer membro)',
      description: 'A tela não é guardada: fica só na memória enquanto o telão está em uso.',
      tags: ['músicas'], operationId: 'comandarTelao', security: seguranca,
      params: Param, body: ComandarTelao, response: { 200: EstadoTelao, 400: Erro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    if (!(await podeUsar(req, res, req.params))) return;
    return teloes.comandar(req.params.cultoId, req.body);
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/telao', {
    schema: {
      summary: 'O que está no projetor do culto, para o telão e para a banda acompanhar a cifra',
      description: 'Com `vista`, segura a resposta por até 25 segundos, até a tela mudar.',
      tags: ['músicas'], operationId: 'verTelao', security: seguranca,
      params: Param, querystring: z.object({ vista: z.string().max(40).optional() }),
      response: { 200: EstadoTelao, 401: Erro, 404: Erro, 429: Erro },
    },
  }, async (req, res) => {
    if (!(await podeUsar(req, res, req.params))) return;
    const saiu = new AbortController();
    res.raw.once('close', () => saiu.abort());
    const e = await teloes.esperar(req.params.cultoId, req.query.vista, saiu.signal);
    return e ?? res.code(429).send({ erro: 'muitos_teloes', mensagem: 'Já há aparelhos demais acompanhando este culto.' });
  });
};
