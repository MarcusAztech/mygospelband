import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('imagens de fundo do telão', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string; let musico: string; let outro: string; let url: string; let pela: string; let id: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', caminho: string, payload?: object) =>
    app.inject({ method, url: `/v1${caminho}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('foto')]);
  const corpo = (b: Buffer, mais: object = {}) => ({ nome: 'Céu', arquivo: b.toString('base64'), miniatura: jpg.toString('base64'), ...mais });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    [lider, musico, outro] = await Promise.all(['il', 'im', 'io'].map((n) => logar(app, enviador, `${n}-${rodada}@exemplo.com`))) as [string, string, string];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Imagens ${rodada}` })).json().id;
    const vizinha = (await pedir(outro, 'POST', '/igrejas', { nome: `Vizinha I ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    url = `/igrejas/${igreja}/telao/imagens`;
    pela = `/igrejas/${vizinha}/telao/imagens`;
  });
  afterAll(async () => { await fechar?.(); });

  it('qualquer membro guarda; a lista vem sem o arquivo e o arquivo volta igual', async () => {
    const r = await pedir(musico, 'POST', url, corpo(jpg));
    expect(r.statusCode).toBe(201);
    id = r.json().id;
    expect((await pedir(lider, 'GET', url)).json()).toEqual({ itens: [{ id, nome: 'Céu', tamanho: jpg.length, miniatura: jpg.toString('base64') }] });
    const a = await pedir(lider, 'GET', `${url}/${id}/arquivo`);
    expect(a.rawPayload.equals(jpg)).toBe(true);
    expect(a.headers).toMatchObject({ 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff' });
  });

  it('recusa o que não é imagem e o que passa de 1,5 MB', async () => {
    expect((await pedir(musico, 'POST', url, corpo(Buffer.from('%PDF-1.4\n')))).json().erro).toBe('arquivo_invalido');
    expect((await pedir(musico, 'POST', url, corpo(jpg, { miniatura: Buffer.from('<svg/>').toString('base64') }))).json().erro).toBe('arquivo_invalido');
    const limite = 1.5 * 1024 * 1024;
    expect((await pedir(musico, 'POST', url, corpo(Buffer.concat([jpg, Buffer.alloc(limite - jpg.length + 3)])))).statusCode).toBe(400);
  });

  it('outra igreja não vê, não baixa e não apaga', async () => {
    expect((await pedir(outro, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', pela)).json()).toEqual({ itens: [] });
    expect((await pedir(outro, 'GET', `${pela}/${id}/arquivo`)).statusCode).toBe(404);
    expect((await pedir(outro, 'DELETE', `${pela}/${id}`)).statusCode).toBe(404);
  });

  it('para em 12, e só a liderança apaga', async () => {
    for (let i = 1; i < 12; i += 1) expect((await pedir(musico, 'POST', url, corpo(jpg))).statusCode).toBe(201);
    expect((await pedir(musico, 'POST', url, corpo(jpg))).json().erro).toBe('limite');
    expect((await pedir(musico, 'DELETE', `${url}/${id}`)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', `${url}/${id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', `${url}/${id}/arquivo`)).statusCode).toBe(404);
  });
});
