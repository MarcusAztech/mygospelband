import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('baixar todos os meus dados', () => {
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

  it('traz o que a pessoa fez em cada igreja e nada das outras pessoas', async () => {
    const conta = (n: string) => logar(app, enviador, `md-${n}-${rodada}@exemplo.com`);
    const [lider, ana] = [await conta('lider'), await conta('ana')];
    await pedir(ana, 'PUT', '/eu/nome', { nome: 'Ana Dados' });
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Dados ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    const min = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens[0].id;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string }[];
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: membros.map((m) => ({ membroId: m.id, instrumentos: ['voz'] })) });
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/oracao`, { texto: 'Pela saúde da minha mãe', soLideranca: false })).statusCode).toBe(201);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min}/oracao`, { texto: 'Pedido do líder', soLideranca: false })).statusCode).toBe(201);
    await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: 'Recado do líder' });

    const r = await pedir(ana, 'GET', '/eu/dados');
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-disposition']).toMatch(/^attachment; filename="meus-dados-mygospelband-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(r.headers['cache-control']).toBe('no-store');
    const d = r.json();
    expect(d.conta).toMatchObject({ nome: 'Ana Dados', email: `md-ana-${rodada}@exemplo.com` });
    expect(d.conta).not.toHaveProperty('agenda_versao');
    expect(d.igrejas).toHaveLength(1);
    const da = d.igrejas[0];
    expect(da).toMatchObject({ id: igreja, nome: `Dados ${rodada}` });
    expect(da.dados.participacao).toHaveLength(1);
    expect(da.dados.ministerios).toHaveLength(1);
    expect(da.dados.pedidosDeOracao.map((p: { texto: string }) => p.texto)).toEqual(['Pela saúde da minha mãe']);
    expect(da.dados.recadosQueEscrevi).toEqual([]);
    const tudo = JSON.stringify(d);
    expect(tudo).not.toContain('Pedido do líder');
    expect(tudo).not.toContain('Recado do líder');
    expect(tudo).not.toContain(`md-lider-${rodada}`);

    // Quem não está em igreja nenhuma recebe a conta e o resto vazio.
    const bia = await conta('bia');
    const b = (await pedir(bia, 'GET', '/eu/dados')).json();
    expect(b.igrejas).toEqual([]);
    expect(Object.values(b.pessoal).every((l) => Array.isArray(l))).toBe(true);
    expect((await app.inject({ method: 'GET', url: '/v1/eu/dados' })).statusCode).toBe(401);
  });
});
