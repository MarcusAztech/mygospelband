import { ComandarBanda, Erro, EstadoBanda, EstadoSinal, Hora, MandarSinal } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos, usuarios } from '../db/esquema/index.js';
import { exigirIgreja } from '../servicos/acesso.js';
import type { Bandas } from '../servicos/banda-ao-vivo.js';
import { paraEstado, Sinais } from '../servicos/sinal-da-banda.js';

const seguranca = [{ bearer: [] }];
const Param = z.object({ igrejaId: z.uuid(), cultoId: z.uuid() });
/** Música que começa daqui a mais de um minuto, ou que começou há mais de três horas, é relógio errado. */
const ADIANTE_MS = 60_000;
const ATRAS_MS = 3 * 60 * 60 * 1000;

export const rotasBandaAoVivo: FastifyPluginAsyncZod<{ bandas: Bandas }> = async (app, { bandas }) => {
  const sinais = new Sinais();
  app.addHook('preClose', async () => { bandas.fechar(); sinais.fechar(); });

  app.get('/hora', {
    schema: {
      summary: 'Hora do servidor, para os aparelhos da banda acertarem o relógio',
      tags: ['banda'], operationId: 'verHora', response: { 200: Hora },
    },
  }, async (_req, res) => { void res.header('cache-control', 'no-store'); return { agora: Date.now() }; });

  /** Membro da igreja e culto dela. Já responde quando não pode. */
  const podeUsar = async (req: FastifyRequest, res: FastifyReply, { igrejaId, cultoId }: z.infer<typeof Param>) => {
    const ctx = await exigirIgreja(app.banco, req, res, igrejaId);
    if (!ctx) return null;
    const achou = await comContexto(app.banco, ctx, (tx) => tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, cultoId)));
    if (achou.length > 0) return ctx;
    await res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return null;
  };

  const quem = async (ctx: NonNullable<Awaited<ReturnType<typeof podeUsar>>>) => {
    const [eu] = await comContexto(app.banco, ctx, (tx) => tx.select({ id: usuarios.id, nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId)));
    return eu ?? null;
  };

  app.put('/igrejas/:igrejaId/cultos/:cultoId/banda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Começa, muda ou para a música para a banda toda (qualquer membro)',
      description: 'Leva o plano inteiro do andamento, com as horas no relógio do servidor (veja `/v1/hora`). Não é guardado: fica só na memória.',
      tags: ['banda'], operationId: 'comandarBanda', security: seguranca,
      params: Param, body: ComandarBanda, response: { 200: EstadoBanda, 400: Erro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await podeUsar(req, res, req.params);
    if (!ctx) return;
    const inicio = req.body.andamento?.inicio;
    if (inicio !== undefined && (inicio > Date.now() + ADIANTE_MS || inicio < Date.now() - ATRAS_MS)) {
      return res.code(400).send({ erro: 'relogio', mensagem: 'O relógio deste aparelho não bate com o do servidor. Abra a tela de novo.' });
    }
    return bandas.comandar(req.params.cultoId, req.body, await quem(ctx));
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/banda', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Em que ponto da música a banda está, para todos os aparelhos andarem juntos',
      description: 'Com `vista`, segura a resposta por até 25 segundos, até alguém mandar algo novo.',
      tags: ['banda'], operationId: 'verBanda', security: seguranca,
      params: Param, querystring: z.object({ vista: z.string().max(40).optional() }),
      response: { 200: EstadoBanda, 401: Erro, 404: Erro, 429: Erro },
    },
  }, async (req, res) => {
    if (!(await podeUsar(req, res, req.params))) return;
    const saiu = new AbortController();
    res.raw.once('close', () => saiu.abort());
    const e = await bandas.esperar(req.params.cultoId, req.query.vista, saiu.signal);
    return e ?? res.code(429).send({ erro: 'muitos_aparelhos', mensagem: 'Já há aparelhos demais acompanhando este culto.' });
  });

  app.put('/igrejas/:igrejaId/cultos/:cultoId/sinal', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Manda um recado rápido para a tela da banda (qualquer membro)',
      description: 'Um dos recados combinados, como "Segura aqui" ou "Vamos para: Refrão". Não é guardado: fica só na memória e some da tela sozinho.',
      tags: ['banda'], operationId: 'mandarSinal', security: seguranca,
      params: Param, body: MandarSinal, response: { 200: EstadoSinal, 400: Erro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await podeUsar(req, res, req.params);
    if (!ctx) return;
    return sinais.mandar(req.params.cultoId, req.body, await quem(ctx));
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/sinal', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'O último recado rápido para a banda',
      description: 'Com `vista`, segura a resposta por até 25 segundos, até alguém mandar outro.',
      tags: ['banda'], operationId: 'verSinal', security: seguranca,
      params: Param, querystring: z.object({ vista: z.string().max(40).optional() }),
      response: { 200: EstadoSinal, 401: Erro, 404: Erro, 429: Erro },
    },
  }, async (req, res) => {
    if (!(await podeUsar(req, res, req.params))) return;
    const saiu = new AbortController();
    res.raw.once('close', () => saiu.abort());
    const e = await sinais.esperar(req.params.cultoId, req.query.vista, saiu.signal);
    return e ? paraEstado(e) : res.code(429).send({ erro: 'muitos_aparelhos', mensagem: 'Já há aparelhos demais acompanhando este culto.' });
  });
};
