import { ListaMusicas } from '@mgb/contratos';
import { asc, isNull } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { musicas } from '../db/esquema/index.js';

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
  }, async (req) => {
    const linhas = await comContexto(app.banco, {}, (tx) =>
      tx.select({
        id: musicas.id,
        titulo: musicas.titulo,
        autores: musicas.autores,
        camada: musicas.camada,
        tomOriginal: musicas.tomOriginal,
        bpm: musicas.bpm,
      })
        .from(musicas)
        .where(isNull(musicas.igrejaId))
        .orderBy(asc(musicas.titulo))
        .limit(req.query.limite),
    );
    return { itens: linhas };
  });
};
