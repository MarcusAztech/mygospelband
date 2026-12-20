import { ListaMusicas } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { listarMusicasPublicas } from '../servicos/consultas.js';

export const rotasMusicas: FastifyPluginAsyncZod = async (app) => {
  // Catálogo público ("Nosso" e "Da comunidade"). Não precisa de login.
  // As músicas "Da igreja" entram com o login, no próximo PR.
  app.get('/musicas', {
    schema: {
      summary: 'Lista o catálogo público de músicas',
      tags: ['músicas'],
      operationId: 'listarMusicasPublicas',
      querystring: z.object({ limite: z.coerce.number().int().min(1).max(100).default(50) }),
      response: { 200: ListaMusicas },
    },
  }, async (req) => ({ itens: await listarMusicasPublicas(app.banco, req.query.limite) }));
};
