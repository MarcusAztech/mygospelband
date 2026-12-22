import { datasDoAno, datasEspeciaisAte, pascoa } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('calendário das datas especiais', () => {
  it('Páscoa e as datas móveis', () => {
    expect(['2024', '2025', '2026', '2027', '2030'].map((a) => pascoa(Number(a)))).toEqual(['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2030-04-21']);
    const d = Object.fromEntries(datasDoAno(2026).map((x) => [x.chave, x.dia]));
    expect(d).toMatchObject({ 'sexta-santa': '2026-04-03', pentecostes: '2026-05-24', maes: '2026-05-10', pais: '2026-08-09', biblia: '2026-12-13', 'ano-novo': '2026-01-04' });
  });

  it('corta pela janela, atravessa o ano e junta os encontros', () => {
    const r = datasEspeciaisAte('2026-12-20', 20, new Map([['2026-12-25', [{ id: randomUUID(), tipo: 'evento' as const, titulo: 'Cantata' }]]]));
    expect(r.map((x) => x.chave)).toEqual(['natal', 'virada', 'ano-novo']);
    expect(r[0]!.encontros[0]!.titulo).toBe('Cantata');
    expect(r[1]!.encontros).toEqual([]);
  });
});

describe.skipIf(!temBanco)('rota das datas especiais', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('lista as datas do próximo ano para quem é da igreja', async () => {
    const lider = await logar(app, enviador, `de-lider-${rodada}@exemplo.com`);
    const fora = await logar(app, enviador, `de-fora-${rodada}@exemplo.com`);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Datas ${rodada}` })).json().id;
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/datas-especiais?dias=366`);
    expect(r.statusCode).toBe(200);
    expect(r.json().itens.map((x: { chave: string }) => x.chave)).toEqual(expect.arrayContaining(['pascoa', 'natal', 'maes']));
    expect((await pedir(fora, 'GET', `/igrejas/${igreja}/datas-especiais`)).statusCode).toBe(404);
  });
});
