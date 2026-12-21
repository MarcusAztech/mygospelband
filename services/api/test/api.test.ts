import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, type Cenario } from './ajuda.js';

describe.skipIf(!temBanco)('API', () => {
  let c: Cenario;
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;

  beforeAll(async () => {
    c = await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador: new EnviadorMemoria() });
    fechar = async () => {
      await app.close();
      await pool.end();
    };
  });
  afterAll(async () => {
    await fechar?.();
  });

  it('GET /saude responde ok com o banco no ar', async () => {
    const r = await app.inject({ method: 'GET', url: '/saude' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ situacao: 'ok', banco: 'ok' });
  });

  it('GET /v1/musicas lista o catálogo público e nenhuma música de igreja', async () => {
    const r = await app.inject({ method: 'GET', url: '/v1/musicas?limite=100' });
    expect(r.statusCode).toBe(200);
    const ids = (r.json().itens as { id: string }[]).map((m) => m.id);
    expect(ids).toContain(c.musicaPublica);
    expect(ids).not.toContain(c.musicaDeA);
    expect(ids).not.toContain(c.musicaDeB);
  });

  it('GET /v1/musicas recusa limite fora da faixa', async () => {
    const r = await app.inject({ method: 'GET', url: '/v1/musicas?limite=1000' });
    expect(r.statusCode).toBe(400);
  });

  it('GET /v1/openapi.json descreve as rotas', async () => {
    const r = await app.inject({ method: 'GET', url: '/v1/openapi.json' });
    expect(r.statusCode).toBe(200);
    const doc = r.json();
    expect(doc.openapi).toMatch(/^3\./);
    expect(Object.keys(doc.paths)).toEqual(expect.arrayContaining(['/saude', '/v1/musicas']));
  });
});

describe.skipIf(!temBanco)('CORS', () => {
  it('libera PUT e DELETE para as origens permitidas (o app web edita repertório e escala)', async () => {
    const { banco, pool } = criarBanco(URL_APP!);
    const app = await criarApp({
      banco, segredoLogin: SEGREDO_TESTE, enviador: new EnviadorMemoria(),
      origensPermitidas: ['http://localhost:8081'],
    });
    const r = await app.inject({
      method: 'OPTIONS', url: '/v1/igrejas/x/cultos/y/repertorio',
      headers: { origin: 'http://localhost:8081', 'access-control-request-method': 'PUT' },
    });
    expect(r.statusCode).toBe(204);
    expect(r.headers['access-control-allow-methods']).toContain('PUT');
    expect(r.headers['access-control-allow-methods']).toContain('DELETE');
    expect(r.headers['access-control-allow-methods']).toContain('PATCH');
    await app.close();
    await pool.end();
  });
});
