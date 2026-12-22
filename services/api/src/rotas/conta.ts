import { Erro, ExcluirConta, PreviaExclusao } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { usuarios } from '../db/esquema/index.js';

const seguranca = [{ bearer: [] }];

export const rotasConta: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/eu/exclusao', {
    schema: {
      summary: 'O que acontece se eu excluir a minha conta',
      tags: ['login'], operationId: 'verExclusao', security: seguranca,
      response: { 200: PreviaExclusao, 401: Erro },
    },
  }, async (req) => {
    const { rows } = await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.execute<{ id: string; nome: string; sozinho: boolean }>(sql`select igreja_id as id, nome, sozinho from mgb_exclusao_previa()`));
    const lista = (sozinho: boolean) => rows.filter((i) => i.sozinho === sozinho).map(({ id, nome }) => ({ id, nome }));
    return { igrejasApagadas: lista(true), igrejasSemLider: lista(false) };
  });

  app.delete('/eu', {
    schema: {
      summary: 'Exclui a minha conta, na hora e sem volta',
      description: 'Apaga o cadastro, o progresso, as escalas e as sessões. A igreja em que só a pessoa participa sai junto; numa igreja com mais gente, é preciso haver outra pessoa na liderança.',
      tags: ['login'], operationId: 'excluirConta', security: seguranca,
      body: ExcluirConta,
      response: { 204: z.null(), 400: Erro, 401: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const r = await comContexto(app.banco, { usuarioId: req.usuarioId! }, async (tx) => {
      const [eu] = await tx.select({ email: usuarios.email }).from(usuarios).where(eq(usuarios.id, req.usuarioId!));
      if (eu?.email.toLowerCase() !== req.body.email.toLowerCase()) return 'email_diferente' as const;
      const { rows } = await tx.execute<{ ok: boolean }>(sql`select mgb_excluir_conta() as ok`);
      return rows[0]!.ok ? 'ok' as const : 'sem_lider' as const;
    });
    if (r === 'email_diferente') return res.code(400).send({ erro: r, mensagem: 'O e-mail digitado não é o desta conta.' });
    if (r === 'sem_lider') {
      return res.code(409).send({ erro: 'sem_lideranca', mensagem: 'Uma igreja ficaria sem liderança. Passe a liderança para outra pessoa antes.' });
    }
    return res.code(204).send(null);
  });
};
