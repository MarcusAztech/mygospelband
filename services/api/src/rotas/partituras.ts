import { AnexarPartitura, Erro, ListaPartituras, Partitura } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import {
  anexarPartitura, apagarPartitura, arquivoDaPartitura, listarPartituras, partiturasDoCulto, type RecusaPartitura,
} from '../servicos/partituras.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamVersao = ParamIgreja.extend({ musicaId: z.uuid(), versaoId: z.uuid() });
const ParamPartitura = ParamIgreja.extend({ partituraId: z.uuid() });
const naoAchei = (mensagem: string) => ({ erro: 'nao_encontrado', mensagem });
const RECUSAS: Record<RecusaPartitura, [400 | 404 | 409, string, string]> = {
  versao: [404, 'nao_encontrado', 'Versão da igreja não encontrada.'],
  tipo: [400, 'arquivo_invalido', 'Envie um PDF, PNG ou JPG.'],
  tamanho: [400, 'arquivo_grande', 'O arquivo passa de 5 MB.'],
  retirada: [409, 'obra_retirada', 'Esta música saiu a pedido de quem tem o direito e não aceita partitura.'],
  quantidade: [409, 'limite', 'Esta versão já tem 10 partituras. Apague uma para anexar outra.'],
  espaco: [409, 'sem_espaco', 'O espaço de partituras da igreja acabou. Apague as que não usa mais.'],
};

export const rotasPartituras: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/partituras', {
    schema: {
      summary: 'Partituras da versão (só a igreja vê)',
      tags: ['músicas'], operationId: 'listarPartituras', security: seguranca,
      params: ParamVersao, response: { 200: ListaPartituras, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarPartituras(tx, req.params.musicaId, req.params.versaoId)) };
  });

  app.post('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/partituras', {
    // O arquivo de 5 MB vira uns 7 MB em base64.
    bodyLimit: 7.5 * 1024 * 1024,
    schema: {
      summary: 'Anexa uma partitura em PDF, PNG ou JPG, até 5 MB (qualquer membro)',
      description: 'Precisa dizer de onde veio. Fica só no banco da igreja e não vai para a comunidade.',
      tags: ['músicas'], operationId: 'anexarPartitura', security: seguranca,
      params: ParamVersao, body: AnexarPartitura, response: { 201: Partitura, 400: Erro, 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const { musicaId, versaoId } = req.params;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const p = await anexarPartitura(tx, ctx, musicaId, versaoId, req.body);
      if (typeof p !== 'string') await auditar(tx, ctx, 'anexar', 'versao_partituras', p.id, { nome: p.nome, origem: p.origem, detalheOrigem: p.detalheOrigem });
      return p;
    });
    if (typeof r !== 'string') return res.code(201).send(r);
    const [codigo, erro, mensagem] = RECUSAS[r];
    return res.code(codigo).send({ erro, mensagem });
  });

  app.get('/igrejas/:igrejaId/partituras/:partituraId/arquivo', {
    schema: {
      summary: 'Baixa o arquivo da partitura (só a igreja)',
      tags: ['músicas'], operationId: 'baixarPartitura', security: seguranca,
      params: ParamPartitura, response: { 200: z.any().describe('O arquivo em PDF, PNG ou JPG'), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const a = await comContexto(app.banco, ctx, (tx) => arquivoDaPartitura(tx, req.params.partituraId));
    if (!a) return res.code(404).send(naoAchei('Partitura não encontrada.'));
    // Sem cache: depois de uma retirada, o arquivo não pode continuar guardado no aparelho.
    return res.header('content-type', a.tipo).header('cache-control', 'private, no-store')
      .header('x-content-type-options', 'nosniff').header('content-disposition', 'attachment').send(a.conteudo);
  });

  app.delete('/igrejas/:igrejaId/partituras/:partituraId', {
    schema: {
      summary: 'Apaga a partitura (liderança)',
      tags: ['músicas'], operationId: 'apagarPartitura', security: seguranca,
      params: ParamPartitura, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const p = await comContexto(app.banco, ctx, async (tx) => {
      const r = await apagarPartitura(tx, req.params.partituraId);
      if (r) await auditar(tx, ctx, 'apagar', 'versao_partituras', req.params.partituraId, r);
      return r;
    });
    return p ? res.code(204).send(null) : res.code(404).send(naoAchei('Partitura não encontrada.'));
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/partituras', {
    schema: {
      summary: 'Partituras das versões que estão no repertório do culto',
      tags: ['músicas'], operationId: 'partiturasDoCulto', security: seguranca,
      params: ParamIgreja.extend({ cultoId: z.uuid() }), response: { 200: ListaPartituras, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => partiturasDoCulto(tx, req.params.cultoId));
    return itens ? { itens } : res.code(404).send(naoAchei('Culto não encontrado.'));
  });
};
