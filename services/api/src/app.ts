import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import Fastify from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Banco } from './db/cliente.js';
import { rotasMusicas } from './rotas/musicas.js';
import { rotasSaude } from './rotas/saude.js';
import { VERSAO } from './config.js';

export interface OpcoesApp {
  banco: Banco;
  origensPermitidas?: string[];
  log?: boolean;
}

/** Monta a API sem abrir porta, para os testes chamarem com `app.inject`. */
export async function criarApp(opcoes: OpcoesApp) {
  const app = Fastify({ logger: opcoes.log ?? false }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, { origin: opcoes.origensPermitidas ?? false });
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'MyGospelBand API',
        version: VERSAO,
        description: 'Toda funcionalidade nasce com API (OpenAPI) e ferramenta MCP.',
      },
    },
    transform: jsonSchemaTransform,
  });

  app.decorate('banco', opcoes.banco);
  await app.register(rotasSaude);
  await app.register(rotasMusicas, { prefix: '/v1' });

  app.get('/v1/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  return app;
}

declare module 'fastify' {
  interface FastifyInstance {
    banco: Banco;
  }
}
