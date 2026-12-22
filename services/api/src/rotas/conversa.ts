import { EnviarMensagem, Erro, ListaConversas, MensagemConversa, PaginaConversa } from '@mgb/contratos';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { conversaMensagens, membros, ministerioMembros, ministerios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { lerConversa, listarConversas, podeConversar, umaMensagem } from '../servicos/conversa.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamMinisterio = ParamIgreja.extend({ ministerioId: z.uuid() });
const ParamMensagem = ParamIgreja.extend({ mensagemId: z.uuid() });
const naoEncontrada = { erro: 'nao_encontrado', mensagem: 'Conversa não encontrada.' };
/** Só um aviso no celular por conversa a cada 2 minutos: quem está conversando não fica vibrando a cada linha. */
const SILENCIO_MS = 2 * 60_000;

/** Conversa do ministério: quem é do ministério e a liderança da igreja conversam; o resto da igreja não vê. */
export const rotasConversa: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/conversas', {
    schema: {
      summary: 'Conversas que eu posso abrir, com a última mensagem',
      tags: ['ministério'], operationId: 'listarConversas', security: seguranca,
      params: ParamIgreja, response: { 200: ListaConversas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarConversas(tx)) };
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/conversa', {
    schema: {
      summary: 'Mensagens da conversa do ministério',
      description: 'Até 50, da mais velha para a mais nova. `antes=<id>` traz as anteriores; `depois=<id>` só as que chegaram depois dessa (para ir atualizando).',
      tags: ['ministério'], operationId: 'lerConversa', security: seguranca,
      params: ParamMinisterio, querystring: z.object({ antes: z.uuid().optional(), depois: z.uuid().optional() }),
      response: { 200: PaginaConversa, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const r = await comContexto(app.banco, ctx, async (tx) => (await podeConversar(tx, req.params.ministerioId)
      ? lerConversa(tx, req.params.ministerioId, eu, req.query) : null));
    if (!r) return res.code(404).send(naoEncontrada);
    return r;
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/conversa', {
    schema: {
      summary: 'Mandar mensagem na conversa do ministério',
      description: 'Quem é do ministério recebe aviso no celular (no máximo um a cada 2 minutos por conversa).',
      tags: ['ministério'], operationId: 'mandarMensagem', security: seguranca,
      params: ParamMinisterio, body: EnviarMensagem, response: { 201: MensagemConversa, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await podeConversar(tx, req.params.ministerioId))) return null;
      const anterior = (await tx.execute<{ criado_em: Date | string }>(sql`SELECT criado_em FROM conversa_mensagens
        WHERE ministerio_id = ${req.params.ministerioId} ORDER BY id DESC LIMIT 1`)).rows[0];
      const [m] = await tx.insert(conversaMensagens).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, autorId: ctx.usuarioId, texto: req.body.texto,
      }).returning({ id: conversaMensagens.id });
      const avisar = !anterior || Date.now() - new Date(anterior.criado_em).getTime() > SILENCIO_MS;
      const para = avisar ? (await tx.select({ id: membros.usuarioId }).from(ministerioMembros)
        .innerJoin(membros, eq(membros.id, ministerioMembros.membroId))
        .where(eq(ministerioMembros.ministerioId, req.params.ministerioId))).map((p) => p.id).filter((id) => id !== ctx.usuarioId) : [];
      const [min] = await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      return { mensagem: (await umaMensagem(tx, m!.id, eu))!, para, ministerio: min?.nome ?? 'Ministério' };
    });
    if (!r) return res.code(404).send(naoEncontrada);
    if (opcoes.push && r.para.length) {
      const texto = req.body.texto.replace(/\s+/g, ' ');
      void opcoes.push.avisar(r.para, {
        titulo: r.ministerio, corpo: `${r.mensagem.autor?.nome.split(' ')[0] ?? 'Alguém'}: ${texto.length > 120 ? `${texto.slice(0, 117)}…` : texto}`,
        url: `/conversa/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}`, etiqueta: `conversa-${req.params.ministerioId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da conversa não saiu'));
    }
    return res.code(201).send(r.mensagem);
  });

  app.delete('/igrejas/:igrejaId/conversa/:mensagemId', {
    schema: {
      summary: 'Apagar uma mensagem (quem escreveu ou a liderança)',
      description: 'Some o texto; fica "mensagem apagada" no lugar.',
      tags: ['ministério'], operationId: 'apagarMensagem', security: seguranca,
      params: ParamMensagem, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const lideranca = PAPEIS_GESTAO.includes(ctx.papel);
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.update(conversaMensagens).set({ apagadaEm: new Date() })
        .where(and(eq(conversaMensagens.id, req.params.mensagemId), isNull(conversaMensagens.apagadaEm),
          lideranca ? undefined : eq(conversaMensagens.autorId, ctx.usuarioId)))
        .returning({ id: conversaMensagens.id });
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Mensagem não encontrada.' });
    return res.code(204).send(null);
  });
};
