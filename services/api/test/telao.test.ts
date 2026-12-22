import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { Teloes } from '../src/servicos/telao.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const tela = { musica: 1, titulo: 'Canção', parte: 'Refrão', linhas: ['Linha de exemplo'], abertura: false, indice: 3 };

describe('Teloes', () => {
  const vivo = () => new AbortController().signal;
  it('responde na hora a quem está atrasado e solta quem espera quando muda', async () => {
    const t = new Teloes(5000);
    expect(await t.esperar('c', undefined, vivo())).toEqual({ versao: '0', ativo: false, tela: null });
    const esperando = t.esperar('c', '0', vivo());
    const novo = t.comandar('c', { ativo: true, tela });
    expect(await esperando).toEqual(novo);
    t.comandar('outro', { ativo: true, tela: null });
    expect(t.ver('c')).toEqual(novo);
  });
  it('desiste no tempo, quando a pessoa sai e quando a API fecha', async () => {
    expect((await new Teloes(20).esperar('c', '0', vivo()))?.versao).toBe('0');
    const t = new Teloes(60_000);
    const saiu = new AbortController();
    const a = t.esperar('c', '0', saiu.signal);
    saiu.abort();
    await a;
    const b = t.esperar('c', '0', vivo());
    t.fechar();
    await b;
  });
  it('desligar não deixa a letra na memória, e há limite de quem espera', async () => {
    const t = new Teloes(60_000);
    t.comandar('c', { ativo: true, tela });
    const e = t.comandar('c', { ativo: false, tela });
    expect(e.tela).toBeNull();
    const filas = Array.from({ length: 60 }, () => t.esperar('c', e.versao, vivo()));
    expect(await t.esperar('c', e.versao, vivo())).toBeNull();
    t.fechar();
    await Promise.all(filas);
  });
});

describe.skipIf(!temBanco)('telão pela internet', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let membro: string; let outro: string; let url: string; let deFora: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', caminho: string, payload?: object) =>
    app.inject({ method, url: `/v1${caminho}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    membro = await logar(app, enviador, `tm-${rodada}@exemplo.com`);
    outro = await logar(app, enviador, `to-${rodada}@exemplo.com`);
    const igreja = (await pedir(membro, 'POST', '/igrejas', { nome: `Telão ${rodada}` })).json().id;
    const vizinha = (await pedir(outro, 'POST', '/igrejas', { nome: `Vizinha T ${rodada}` })).json().id;
    const culto = (await pedir(membro, 'POST', `/igrejas/${igreja}/cultos`, { data: '2027-01-10T19:00:00-03:00' })).json().id;
    url = `/igrejas/${igreja}/cultos/${culto}/telao`;
    deFora = `/igrejas/${vizinha}/cultos/${culto}/telao`;
  });
  afterAll(async () => { await fechar?.(); });

  it('o projetor que espera recebe a tela assim que o celular manda', async () => {
    const parado = (await pedir(membro, 'GET', url)).json();
    expect(parado).toMatchObject({ ativo: false, tela: null });
    const projetor = pedir(membro, 'GET', `${url}?vista=${parado.versao}`).then((r) => r.json());
    await new Promise((r) => setTimeout(r, 100));
    expect((await pedir(membro, 'PUT', url, { ativo: true, tela })).statusCode).toBe(200);
    expect(await projetor).toMatchObject({ ativo: true, tela });
  });

  it('outra igreja não vê nem comanda', async () => {
    for (const u of [url, deFora]) {
      expect((await pedir(outro, 'GET', u)).statusCode).toBe(404);
      expect((await pedir(outro, 'PUT', u, { ativo: true, tela })).statusCode).toBe(404);
    }
    expect((await pedir(membro, 'PUT', url, { ativo: true, tela: { ...tela, linhas: Array(9).fill('x') } })).statusCode).toBe(400);
    expect((await pedir(membro, 'PUT', url, { ativo: true, tela: { ...tela, fundo: 'red' } })).statusCode).toBe(400);
    expect((await pedir(membro, 'PUT', url, { ativo: true, tela: { ...tela, fundo: '#102030', maiusculas: true } })).json().tela).toMatchObject({ fundo: '#102030', maiusculas: true });
  });
});
