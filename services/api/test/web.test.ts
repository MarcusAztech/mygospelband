import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

describe.skipIf(!temBanco)('app web servido pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  beforeAll(async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'mgb-web-'));
    writeFileSync(join(pasta, 'index.html'), '<html>app</html>');
    writeFileSync(join(pasta, 'favicon.ico'), 'ico');
    writeFileSync(join(pasta, 'sw.js'), '// sw');
    mkdirSync(join(pasta, 'site', 'planos'), { recursive: true });
    writeFileSync(join(pasta, 'site', 'index.html'), '<html>site</html>');
    writeFileSync(join(pasta, 'site', '404.html'), '<html>fora do compasso</html>');
    writeFileSync(join(pasta, 'site', 'planos', 'index.html'), '<html>planos</html>');
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador: new EnviadorMemoria(), pastaWeb: pasta });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => fechar());

  it('serve o index na raiz e nas rotas do app', async () => {
    expect((await app.inject({ url: '/' })).body).toContain('app');
    const r = await app.inject({ url: '/culto/123' });
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain('app');
    expect((await app.inject({ url: '/favicon.ico' })).body).toBe('ico');
    // O arquivo que abre o app sem internet não pode ficar preso numa versão antiga.
    expect((await app.inject({ url: '/sw.js' })).headers['cache-control']).toBe('public, max-age=0');
  });

  it('rotas da API continuam respondendo JSON, inclusive 404', async () => {
    expect((await app.inject({ url: '/saude' })).json().situacao).toBe('ok');
    const r = await app.inject({ url: '/v1/nao-existe' });
    expect(r.statusCode).toBe(404);
    expect(r.json().erro).toBe('nao_encontrado');
  });

  it('serve o site de apresentação em /site, sem mudar o que a raiz mostra', async () => {
    expect((await app.inject({ url: '/site/' })).body).toContain('site');
    expect((await app.inject({ url: '/site/planos/' })).body).toContain('planos');
    expect((await app.inject({ url: '/site' })).headers.location).toBe('/site/');
    expect((await app.inject({ url: '/site/planos?origem=whatsapp' })).headers.location).toBe('/site/planos/');
    expect((await app.inject({ url: '/' })).body).toContain('app');
  });

  it('endereço do site que não existe mostra a 404 do site, e nunca sai da pasta dele', async () => {
    for (const url of ['/site/nada', '/site/..%2f..%2fetc', '/site/%', '/site//exemplo.com']) {
      const r = await app.inject({ url });
      expect([400, 404], url).toContain(r.statusCode);
      expect(r.headers.location, url).toBeUndefined();
    }
    const r = await app.inject({ url: '/site/nada' });
    expect(r.statusCode).toBe(404);
    expect(r.body).toContain('fora do compasso');
    expect((await app.inject({ url: '/sitemap' })).body).toContain('app');
  });
});
