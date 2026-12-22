import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { deOutrosMinisterios } from '../src/servicos/sugestao.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('deOutrosMinisterios', () => {
  it('uma vez por função, quem tocou menos primeiro, até 3', () => {
    const c = (nome: string, vezes: number, instrumentos: ('baixo' | 'voz')[]) =>
      ({ membroId: randomUUID(), nome, avatar: null, instrumentos, vezes, ultima: null });
    const fora = [c('Rui', 3, ['baixo']), c('Lia', 0, ['baixo']), c('Gil', 1, ['baixo']), c('Ivo', 2, ['baixo']), c('Eva', 0, ['voz'])];
    const r = deOutrosMinisterios(['Baixo', 'Baixo', 'Som'], fora);
    expect(r.map((x) => [x.funcao, x.nome])).toEqual([['Baixo', 'Lia'], ['Baixo', 'Gil'], ['Baixo', 'Ivo']]);
  });
});

describe.skipIf(!temBanco)('sugestão com gente de outros ministérios', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('sem baixista no ministério, sugere quem toca baixo na igreja e dá para escalar', async () => {
    const conta = (n: string) => logar(app, enviador, `df-${n}-${rodada}@exemplo.com`);
    const [lider, ana, rui] = [await conta('lider'), await conta('ana'), await conta('rui')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `De fora ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, rui]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mAna, mRui] = [await membro(ana), await membro(rui)];
    expect((await pedir(rui, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: ['baixo'] })).statusCode).toBe(200);
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite', vagas: [{ instrumento: 'voz', quantidade: 1 }, { instrumento: 'baixo', quantidade: 1 }] })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: mAna, instrumentos: ['voz'] }] });
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86_400_000).toISOString(), ministerioId: min })).json().id;

    const s = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/sugestao`)).json();
    expect(s.semGente).toEqual(['Baixo']);
    expect(s.deFora).toMatchObject([{ funcao: 'Baixo', membroId: mRui }]);
    const subs = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/substitutos?funcao=Baixo`)).json().itens;
    expect(subs).toMatchObject([{ membroId: mRui }]);
    expect(subs[0].motivo).toMatch(/^de outro ministério, /);
    // Com alguém do ministério livre para a função, os de fora não entram.
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/substitutos?funcao=Voz`)).json().itens).toMatchObject([{ membroId: mAna }]);
    const e = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: mRui, funcao: 'Baixo' });
    expect(e.statusCode).toBeLessThan(300);
  });
});
