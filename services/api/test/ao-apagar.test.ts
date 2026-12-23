import { randomUUID } from 'node:crypto';
import { frasesAoApagar } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('frases do que some ao apagar um ministério', () => {
  it('deixa de fora o que é zero e acerta o plural', () => {
    expect(frasesAoApagar({ nome: 'Louvor', pessoas: 1, mensagens: 12, lugaresFixos: 0, pedidos: 2, encontrosFuturos: 1, equipes: 0 })).toEqual({
      somem: ['1 pessoa sai do ministério (continuam na igreja)', '12 mensagens da conversa', '2 pedidos para entrar'],
      ficam: ['1 encontro marcado continua, com a escala, sem ministério'],
    });
    expect(frasesAoApagar({ nome: 'X', pessoas: 0, mensagens: 0, lugaresFixos: 0, pedidos: 0, encontrosFuturos: 0, equipes: 0 })).toEqual({ somem: [], ficam: [] });
  });
});

describe.skipIf(!temBanco)('o que some ao apagar um ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const c = criarBanco(URL_APP!);
    app = await criarApp({ banco: c.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await c.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('conta pessoas, conversa e encontros; só a liderança vê', async () => {
    const lider = await logar(app, enviador, `apagar-lider-${rodada}@exemplo.com`);
    const musico = await logar(app, enviador, `apagar-musico-${rodada}@exemplo.com`);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Apagar ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda jovem' })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: membro, instrumentos: ['baixo'] }] })).statusCode).toBe(200);
    await pedir(musico, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'Ensaio às 19h' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86400_000).toISOString(), ministerioId: min });

    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/ministerios/${min}/ao-apagar`)).statusCode).toBe(403);
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/ao-apagar`);
    expect(r.json()).toEqual({ nome: 'Banda jovem', pessoas: 1, mensagens: 1, lugaresFixos: 0, pedidos: 0, encontrosFuturos: 1, equipes: 0 });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${randomUUID()}/ao-apagar`)).statusCode).toBe(404);
  });
});
