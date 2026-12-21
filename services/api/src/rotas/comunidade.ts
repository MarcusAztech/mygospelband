import { DecidirDenuncia, Denunciar, EnviarParaComunidade, Erro, FilaRevisao, ListaPublicacoes, Publicacao } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import {
  decidirDenuncia, denunciarMusica, filaRevisao, listarPublicacoes, publicarNaComunidade, retirarPublicacao, souRevisor,
} from '../servicos/comunidade.js';
import { buscarMusica } from '../servicos/musicas.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamId = z.object({ id: z.uuid() });
const Feito = z.object({ feito: z.literal(true) });
const feito = { feito: true } as const;
const naoAchei = (mensagem: string) => ({ erro: 'nao_encontrado', mensagem });
const soRevisor = { erro: 'sem_permissao', mensagem: 'Só quem revisa o banco da comunidade pode fazer isso.' };

export const rotasComunidade: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);
  const comoUsuario = <T>(usuarioId: string, fn: (tx: Transacao) => Promise<T>) => comContexto(app.banco, { usuarioId }, fn);

  app.post('/igrejas/:igrejaId/musicas/:musicaId/publicacao', {
    schema: {
      summary: 'Publica uma música da igreja no banco "Da comunidade" (liderança)',
      description: 'Precisa dizer quem autorizou. Aparece na hora para todas as igrejas; as observações da igreja não vão junto.',
      tags: ['comunidade'], operationId: 'enviarParaComunidade', security: seguranca,
      params: ParamIgreja.extend({ musicaId: z.uuid() }), body: EnviarParaComunidade,
      response: { 201: Publicacao, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const m = await buscarMusica(tx, req.params.musicaId);
      if (!m || m.camada !== 'igreja') return 'musica' as const;
      const p = await publicarNaComunidade(tx, m, req.body);
      if (p) await auditar(tx, ctx, 'publicar_comunidade', 'publicacoes', p.id, req.body);
      return p;
    });
    if (r === 'musica') return res.code(404).send(naoAchei('Música da igreja não encontrada.'));
    if (!r) return res.code(409).send({ erro: 'ja_enviada', mensagem: 'Essa música já está publicada na comunidade.' });
    return res.code(201).send(r);
  });

  app.get('/igrejas/:igrejaId/publicacoes', {
    schema: {
      summary: 'O que a igreja publicou na comunidade e a situação de cada música',
      tags: ['comunidade'], operationId: 'listarPublicacoes', security: seguranca,
      params: ParamIgreja, response: { 200: ListaPublicacoes, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarPublicacoes(tx)) };
  });

  app.post('/igrejas/:igrejaId/publicacoes/:id/retirada', {
    schema: {
      summary: 'Retira da comunidade uma música que a igreja enviou (liderança)',
      description: 'Repertórios de outras igrejas mantêm só o título.',
      tags: ['comunidade'], operationId: 'retirarPublicacao', security: seguranca,
      params: ParamIgreja.extend({ id: z.uuid() }), response: { 200: Feito, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await retirarPublicacao(tx, req.params.id);
      if (r) await auditar(tx, ctx, 'retirar_comunidade', 'publicacoes', req.params.id);
      return r;
    });
    return ok ? feito : res.code(404).send(naoAchei('Envio não encontrado.'));
  });

  app.post('/musicas/:id/denuncias', {
    schema: {
      summary: 'Avisa um problema numa música da comunidade (direito autoral, dado errado)',
      tags: ['comunidade'], operationId: 'denunciarMusica', security: seguranca,
      params: ParamId, body: Denunciar, response: { 201: Feito, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ok = await comoUsuario(req.usuarioId!, (tx) => denunciarMusica(tx, req.params.id, req.body.motivo));
    return ok ? res.code(201).send(feito) : res.code(404).send(naoAchei('Música da comunidade não encontrada.'));
  });

  // ---------- Avisos de problema ----------

  app.get('/revisao/acesso', {
    schema: {
      summary: 'Diz se a conta revisa o banco da comunidade',
      tags: ['comunidade'], operationId: 'acessoRevisao', security: seguranca,
      response: { 200: z.object({ revisor: z.boolean() }), 401: Erro },
    },
  }, async (req) => ({ revisor: await comoUsuario(req.usuarioId!, souRevisor) }));

  app.get('/revisao', {
    schema: {
      summary: 'Avisos de problema que esperam decisão (revisores)',
      tags: ['comunidade'], operationId: 'filaRevisao', security: seguranca,
      response: { 200: FilaRevisao, 401: Erro, 403: Erro },
    },
  }, async (req, res) => {
    const fila = await comoUsuario(req.usuarioId!, async (tx) => ((await souRevisor(tx)) ? filaRevisao(tx) : null));
    return fila ?? res.code(403).send(soRevisor);
  });

  app.post('/revisao/denuncias/:id', {
    schema: {
      summary: 'Resolve um aviso de problema: retira a música ou mantém (revisores)',
      tags: ['comunidade'], operationId: 'decidirDenuncia', security: seguranca,
      params: ParamId, body: DecidirDenuncia, response: { 200: Feito, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const r = await comoUsuario(req.usuarioId!, async (tx) =>
      ((await souRevisor(tx)) ? decidirDenuncia(tx, req.params.id, req.body.retirar) : null));
    if (r === null) return res.code(403).send(soRevisor);
    return r ? feito : res.code(404).send(naoAchei('Esse aviso já foi resolvido.'));
  });
};
