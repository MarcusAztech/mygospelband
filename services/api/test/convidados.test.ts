import { randomUUID } from 'node:crypto';
import { juntarConvidados } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('juntar convidados', () => {
  it('junta pelo nome, conta encontros, ordena funções e ignora recusas', () => {
    const r = juntarConvidados([
      { nome: 'Joana Lima', contato: null, funcao: 'Baixo', data: '2026-11-01T22:00:00Z', recusou: false },
      { nome: ' joana  lima', contato: '11 99999-0000', funcao: 'Baixo', data: '2026-12-01T22:00:00Z', recusou: false },
      { nome: 'Joana Lima', contato: null, funcao: 'Voz', data: '2026-12-01T22:00:00Z', recusou: false },
      { nome: 'Caio', contato: null, funcao: 'Bateria', data: '2026-12-20T22:00:00Z', recusou: true },
      { nome: 'Rui', contato: null, funcao: 'Teclado', data: '2026-10-01T22:00:00Z', recusou: false },
    ]);
    expect(r.map((c) => c.nome)).toEqual(['joana lima', 'Rui']);
    expect(r[0]).toMatchObject({ contato: '11 99999-0000', funcoes: ['Baixo', 'Voz'], vezes: 2, ultimaVez: '2026-12-01T22:00:00.000Z' });
  });
});

describe.skipIf(!temBanco)('convidados de fora', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let igreja: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `conv-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `conv-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Convidados ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    for (const dias of [-20, 5]) {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + dias * 86_400_000).toISOString() })).json().id;
      await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { convidado: { nome: 'Joana Lima', contato: '11999990000' }, funcao: 'Baixo' });
    }
  });
  afterAll(async () => { await fechar?.(); });

  it('a liderança vê quem de fora já tocou; músico não', async () => {
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/convidados`);
    expect(r.statusCode).toBe(200);
    expect(r.json().itens).toEqual([expect.objectContaining({ nome: 'Joana Lima', contato: '11999990000', funcoes: ['Baixo'], vezes: 2 })]);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/convidados`)).statusCode).toBe(403);
  });
});
