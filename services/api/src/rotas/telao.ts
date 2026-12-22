import { ComandarTelao, EnviarImagemTelao, Erro, EstadoTelao, ImagemTelao, ListaImagensTelao } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { Teloes } from '../servicos/telao.js';
import { apagarImagemTelao, arquivoDaImagemTelao, guardarImagemTelao, listarImagensTelao, type RecusaImagem } from '../servicos/telao-imagens.js';

const seguranca = [{ bearer: [] }];
const Param = z.object({ igrejaId: z.uuid(), cultoId: z.uuid() });
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamImagem = ParamIgreja.extend({ imagemId: z.uuid() });
const semImagem = { erro: 'nao_encontrado', mensagem: 'Imagem não encontrada.' };
const RECUSAS: Record<RecusaImagem, [400 | 409, string, string]> = {
  tipo: [400, 'arquivo_invalido', 'Envie uma imagem PNG ou JPG.'],
  tamanho: [400, 'arquivo_grande', 'A imagem passa de 1,5 MB.'],
  quantidade: [409, 'limite', 'A igreja já tem 12 imagens. Apague uma para guardar outra.'],
};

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

  app.get('/igrejas/:igrejaId/telao/imagens', {
    schema: {
      summary: 'Imagens de fundo do telão que a igreja guardou',
      tags: ['músicas'], operationId: 'listarImagensTelao', security: seguranca,
      params: ParamIgreja, response: { 200: ListaImagensTelao, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarImagensTelao(tx, ctx.igrejaId)) };
  });

  app.post('/igrejas/:igrejaId/telao/imagens', {
    // 1,5 MB vira uns 2 MB em base64.
    bodyLimit: 2.5 * 1024 * 1024,
    schema: {
      summary: 'Guarda uma imagem de fundo para o telão, até 1,5 MB (qualquer membro)',
      tags: ['músicas'], operationId: 'guardarImagemTelao', security: seguranca,
      params: ParamIgreja, body: EnviarImagemTelao, response: { 201: ImagemTelao, 400: Erro, 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const i = await guardarImagemTelao(tx, ctx, req.body);
      if (typeof i !== 'string') await auditar(tx, ctx, 'anexar', 'telao_imagens', i.id, { nome: i.nome });
      return i;
    });
    if (typeof r !== 'string') return res.code(201).send(r);
    const [codigo, erro, mensagem] = RECUSAS[r];
    return res.code(codigo).send({ erro, mensagem });
  });

  app.get('/igrejas/:igrejaId/telao/imagens/:imagemId/arquivo', {
    schema: {
      summary: 'Baixa a imagem de fundo do telão (só a igreja)',
      tags: ['músicas'], operationId: 'baixarImagemTelao', security: seguranca,
      params: ParamImagem, response: { 200: z.any().describe('A imagem em PNG ou JPG'), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const a = await comContexto(app.banco, ctx, (tx) => arquivoDaImagemTelao(tx, ctx.igrejaId, req.params.imagemId));
    if (!a) return res.code(404).send(semImagem);
    // O arquivo de um id nunca muda. Guardado no navegador, o projetor não o baixa a cada culto.
    return res.header('content-type', a.tipo).header('cache-control', 'private, max-age=2592000, immutable')
      .header('x-content-type-options', 'nosniff').header('content-disposition', 'attachment').send(a.conteudo);
  });

  app.delete('/igrejas/:igrejaId/telao/imagens/:imagemId', {
    schema: {
      summary: 'Apaga uma imagem de fundo do telão (liderança)',
      tags: ['músicas'], operationId: 'apagarImagemTelao', security: seguranca,
      params: ParamImagem, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const i = await comContexto(app.banco, ctx, async (tx) => {
      const r = await apagarImagemTelao(tx, ctx.igrejaId, req.params.imagemId);
      if (r) await auditar(tx, ctx, 'apagar', 'telao_imagens', req.params.imagemId, r);
      return r;
    });
    return i ? res.code(204).send(null) : res.code(404).send(semImagem);
  });
};
