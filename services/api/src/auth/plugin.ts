import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { sql } from 'drizzle-orm';
import { hashToken } from './seguranca.js';

declare module 'fastify' {
  interface FastifyRequest {
    usuarioId: string | null;
    tokenHash: string | null;
  }
  interface FastifyInstance {
    exigirLogin: (req: FastifyRequest, res: FastifyReply) => Promise<void>;
  }
}

/** Lê "Authorization: Bearer <token>" e descobre o usuário pela função mgb_sessao_usuario. */
export const autenticacao = fp(async (app) => {
  app.decorateRequest('usuarioId', null);
  app.decorateRequest('tokenHash', null);

  app.decorate('exigirLogin', async (req: FastifyRequest, res: FastifyReply) => {
    const cabecalho = req.headers.authorization;
    const token = cabecalho?.startsWith('Bearer ') ? cabecalho.slice(7).trim() : '';
    if (token) {
      const tokenHash = hashToken(token);
      const r = await app.banco.execute<{ usuario_id: string | null }>(
        sql`select mgb_sessao_usuario(${tokenHash}) as usuario_id`);
      const usuarioId = r.rows[0]?.usuario_id ?? null;
      if (usuarioId) {
        req.usuarioId = usuarioId;
        req.tokenHash = tokenHash;
        return;
      }
    }
    await res.code(401).send({ erro: 'nao_autenticado', mensagem: 'Entre de novo para continuar.' });
  });
});
