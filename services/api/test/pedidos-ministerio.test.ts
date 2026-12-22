import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('pedir para entrar no ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const espera = () => new Promise((ok) => setTimeout(ok, 50));
  let lider: string; let ana: string; let bia: string; let fora: string;
  let igreja: string; let min: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `pm-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Pedidos ${rodada}` })).json().id;
    await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` });
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda jovem' })).json().id;
    const sub = (t: string, n: string) => pedir(t, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/pm-${n}-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await sub(lider, 'lider'); await sub(ana, 'ana');
  });
  afterAll(async () => { await fechar?.(); });

  it('a pessoa pede; a liderança é avisada; não dá para pedir duas vezes', async () => {
    const r = await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, { instrumentos: ['violao', 'voz'], recado: 'Toco há 2 anos' });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ estado: 'pendente', instrumentos: ['violao', 'voz'], recado: 'Toco há 2 anos', meu: true, ministerio: 'Banda jovem' });
    await espera();
    expect(push.enviados.find((e) => e.endpoint.endsWith(`pm-lider-${rodada}`))?.carga.titulo).toBe('Pedido para entrar no Banda jovem');
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, {})).statusCode).toBe(409);
  });

  it('cada um vê o seu; a liderança vê todos; de fora não pede', async () => {
    await pedir(bia, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, { instrumentos: ['baixo'] });
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/pedidos-ministerio`)).json().itens.map((p: { instrumentos: string[] }) => p.instrumentos)).toEqual([['baixo']]);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/pedidos-ministerio`)).json().itens).toHaveLength(2);
    expect((await pedir(fora, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, {})).statusCode).toBe(404);
  });

  it('músico não decide; a liderança aceita com outro instrumento e a pessoa entra', async () => {
    const [daAna] = (await pedir(lider, 'GET', `/igrejas/${igreja}/pedidos-ministerio`)).json().itens;
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/pedidos-ministerio/${daAna.id}/decidir`, { aceitar: true })).statusCode).toBe(403);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/pedidos-ministerio/${daAna.id}/decidir`, { aceitar: true, instrumentos: ['violao'] });
    expect(r.statusCode).toBe(200);
    expect(r.json().estado).toBe('aceito');
    await espera();
    expect(push.enviados.find((e) => e.endpoint.endsWith(`pm-ana-${rodada}`))?.carga.titulo).toBe('Você entrou no Banda jovem! 🎉');
    const m = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens.find((x: { id: string }) => x.id === min);
    expect(m.membros.map((p: { nome: string; instrumentos: string[] }) => p.instrumentos)).toEqual([['violao']]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/pedidos-ministerio/${daAna.id}/decidir`, { aceitar: false })).statusCode).toBe(409);
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, {})).statusCode).toBe(409);
  });

  it('a pessoa pode desistir do pendente', async () => {
    expect((await pedir(bia, 'DELETE', `/igrejas/${igreja}/ministerios/${min}/pedidos/meu`)).statusCode).toBe(204);
    expect((await pedir(bia, 'DELETE', `/igrejas/${igreja}/ministerios/${min}/pedidos/meu`)).statusCode).toBe(404);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/pedidos-ministerio`)).json().itens).toEqual([]);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/pedidos-ministerio?todos=true`)).json().itens).toHaveLength(1);
  });

  it('quem já participa pede outro instrumento; aceitar soma aos que já tinha', async () => {
    // Ana entrou com violão. Pedir violão de novo não vale; pedir violão + baixo guarda só o baixo.
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, { instrumentos: ['violao'] })).statusCode).toBe(409);
    const novo = await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, { instrumentos: ['violao', 'baixo'] });
    expect(novo.statusCode).toBe(201);
    expect(novo.json()).toMatchObject({ instrumentos: ['baixo'], jaParticipa: true });
    await espera();
    expect(push.enviados.filter((e) => e.endpoint.endsWith(`pm-lider-${rodada}`)).at(-1)?.carga.corpo).toContain('quer tocar também baixo');
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/pedidos-ministerio/${novo.json().id}/decidir`, { aceitar: true });
    expect(r.json()).toMatchObject({ estado: 'aceito', jaParticipa: true });
    await espera();
    expect(push.enviados.filter((e) => e.endpoint.endsWith(`pm-ana-${rodada}`)).at(-1)?.carga.titulo).toBe('Pedido aceito no Banda jovem! 🎉');
    const m = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens.find((x: { id: string }) => x.id === min);
    expect([...m.membros[0].instrumentos].sort()).toEqual(['baixo', 'violao']);
  });
});
