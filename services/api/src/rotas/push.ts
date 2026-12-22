import { AparelhosPush, Erro, InscreverPush, PreferenciasPush, type CategoriaPush } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { inscricoesPush, usuarios } from '../db/esquema/index.js';
import type { Push } from '../servicos/push.js';
import { listarAparelhos } from '../servicos/push-aparelhos.js';

const seguranca = [{ bearer: [] }];

export const rotasPush: FastifyPluginAsyncZod<{ push: Push }> = async (app, { push }) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/push/chave', {
    schema: {
      summary: 'Chave pública para o aparelho aceitar notificações (VAPID)',
      tags: ['avisos'], operationId: 'chavePush', security: seguranca,
      response: { 200: z.object({ chave: z.string() }), 401: Erro },
    },
  }, async () => ({ chave: await push.chave() }));

  app.get('/eu/push', {
    schema: {
      summary: 'Meus aparelhos com notificação ligada',
      tags: ['avisos'], operationId: 'meusAparelhosPush', security: seguranca,
      response: { 200: AparelhosPush, 401: Erro },
    },
  }, async (req) => ({ itens: await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) => listarAparelhos(tx)) }));

  app.post('/eu/push', {
    schema: {
      summary: 'Liga as notificações neste aparelho',
      description: 'Recebe a inscrição do navegador (PushSubscription). Se o aparelho era de outra conta, passa a ser desta. Guarda até 10 aparelhos por pessoa.',
      tags: ['avisos'], operationId: 'ligarPush', security: seguranca,
      body: InscreverPush,
      response: { 201: z.object({ id: z.uuid() }), 400: Erro, 401: Erro },
    },
  }, async (req, res) => {
    const { endpoint, keys, aparelho } = req.body;
    const id = await comContexto(app.banco, { usuarioId: req.usuarioId! }, async (tx) => {
      const r = await tx.execute<{ id: string }>(sql`select mgb_push_inscrever(${endpoint}, ${keys.p256dh}, ${keys.auth}, ${aparelho ?? null}) as id`);
      return r.rows[0]!.id;
    });
    return res.code(201).send({ id });
  });

  app.delete('/eu/push/:id', {
    schema: {
      summary: 'Desliga as notificações de um aparelho meu',
      tags: ['avisos'], operationId: 'desligarPush', security: seguranca,
      params: z.object({ id: z.uuid() }),
      response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const apagados = await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.delete(inscricoesPush).where(eq(inscricoesPush.id, req.params.id)).returning({ id: inscricoesPush.id }));
    if (apagados.length === 0) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Aparelho não encontrado.' });
    return res.code(204).send(null);
  });

  app.post('/eu/push/teste', {
    config: { rateLimit: { max: 3, timeWindow: '1 minute', keyGenerator: (req) => req.usuarioId ?? req.ip } },
    schema: {
      summary: 'Manda uma notificação de teste para os meus aparelhos',
      tags: ['avisos'], operationId: 'testarPush', security: seguranca,
      response: { 200: z.object({ enviados: z.number().int() }), 401: Erro, 429: Erro },
    },
  }, async (req) => ({
    enviados: await push.avisar([req.usuarioId!], {
      titulo: 'Notificações ligadas', corpo: 'É assim que você vai saber da escala, dos lembretes e do repertório.', url: '/', etiqueta: 'teste',
    }),
  }));

  app.get('/eu/push/preferencias', {
    schema: {
      summary: 'O que eu não quero receber no celular',
      description: 'Grupos: escala (minha escala, lembrete, trocas, vagas), lideranca (quem não pode, quem saiu, pedidos), conversa (conversa do ministério e recados) e estudo.',
      tags: ['avisos'], operationId: 'minhasPreferenciasPush', security: seguranca,
      response: { 200: PreferenciasPush, 401: Erro },
    },
  }, async (req) => ({ silenciados: await silenciadosDe(req.usuarioId!) }));

  app.put('/eu/push/preferencias', {
    schema: {
      summary: 'Escolhe os grupos de notificação que não quero no celular',
      description: 'Vale para todos os meus aparelhos. O e-mail tem a chave própria (PUT /eu/avisos).',
      tags: ['avisos'], operationId: 'definirPreferenciasPush', security: seguranca,
      body: PreferenciasPush,
      response: { 200: PreferenciasPush, 400: Erro, 401: Erro },
    },
  }, async (req) => {
    const silenciados = [...new Set(req.body.silenciados)].sort();
    await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.update(usuarios).set({ pushSilenciados: silenciados }).where(eq(usuarios.id, req.usuarioId!)));
    return { silenciados: silenciados as CategoriaPush[] };
  });

  async function silenciadosDe(usuarioId: string): Promise<CategoriaPush[]> {
    const [u] = await comContexto(app.banco, { usuarioId }, (tx) =>
      tx.select({ s: usuarios.pushSilenciados }).from(usuarios).where(eq(usuarios.id, usuarioId)));
    return (u?.s ?? []) as CategoriaPush[];
  }
};
