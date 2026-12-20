import { Saude } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { VERSAO } from '../config.js';

export const rotasSaude: FastifyPluginAsyncZod = async (app) => {
  app.get('/saude', {
    schema: {
      summary: 'Situação da API e do banco',
      tags: ['operação'],
      response: { 200: Saude },
    },
  }, async () => {
    let banco: 'ok' | 'fora' = 'ok';
    try {
      await app.banco.execute(sql`select 1`);
    } catch {
      banco = 'fora';
    }
    return { situacao: banco === 'ok' ? 'ok' : 'degradado', versao: VERSAO, banco } as const;
  });
};
