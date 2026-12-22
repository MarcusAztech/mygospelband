import { randomUUID } from 'node:crypto';
import { juntarMensagens, temNovidade } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('regras da conversa', () => {
  it('sabe se há novidade', () => {
    expect(temNovidade(null, null)).toBe(false);
    expect(temNovidade({ criadoEm: '2026-12-22T10:00:00Z' }, null)).toBe(true);
    expect(temNovidade({ criadoEm: '2026-12-22T10:00:00Z' }, '2026-12-22T10:00:00Z')).toBe(false);
    expect(temNovidade({ criadoEm: '2026-12-22T10:00:01Z' }, '2026-12-22T10:00:00Z')).toBe(true);
  });
  it('junta sem repetir e em ordem', () => {
    const a = { id: 'a', criadoEm: '1' }; const b = { id: 'b', criadoEm: '2' }; const c = { id: 'c', criadoEm: '3' };
    expect(juntarMensagens([a, b], [b, c]).map((m) => m.id)).toEqual(['a', 'b', 'c']);
    expect(juntarMensagens([c], [a]).map((m) => m.id)).toEqual(['a', 'c']);
  });
});

describe.skipIf(!temBanco)('conversa do ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let caio: string; let fora: string;
  let igreja: string; let min: string; let outroMin: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `cv-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, caio, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Conversa ${rodada}` })).json().id;
    await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` });
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite' })).json().id;
    outroMin = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Infantil' })).json().id;
    await app.inject({ method: 'PUT', url: `/v1/igrejas/${igreja}/ministerios/${min}/membros`, headers: { authorization: `Bearer ${lider}` },
      payload: { membros: [{ membroId: await membro(ana), instrumentos: ['violao'] }, { membroId: await membro(bia), instrumentos: ['voz'] }] } });
    await app.inject({ method: 'PUT', url: `/v1/igrejas/${igreja}/ministerios/${outroMin}/membros`, headers: { authorization: `Bearer ${lider}` },
      payload: { membros: [{ membroId: await membro(caio), instrumentos: ['voz'] }] } });
    await pedir(bia, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/cv-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
  });
  afterAll(async () => { await fechar?.(); });

  it('quem é do ministério manda e lê; a outra pessoa recebe push', async () => {
    const r = await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: '  Ensaio às 19h, levem a capo  ' });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ texto: 'Ensaio às 19h, levem a capo', minha: true, podeApagar: true, apagada: false });
    await new Promise((ok) => setTimeout(ok, 50));
    const aviso = push.enviados.find((e) => e.endpoint.endsWith(`cv-${rodada}`));
    expect(aviso?.carga.titulo).toBe('Banda da noite');
    expect(aviso?.carga.corpo).toMatch(/: Ensaio às 19h/);
    const lida = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json();
    expect(lida.itens).toHaveLength(1);
    expect(lida.itens[0]).toMatchObject({ minha: false, podeApagar: false });
  });

  it('não avisa de novo na mesma conversa logo em seguida', async () => {
    const antes = push.enviados.length;
    await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'E a afinação em Ré' });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.length).toBe(antes);
  });

  it('quem não é do ministério não vê nem escreve; liderança vê', async () => {
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).statusCode).toBe(404);
    expect((await pedir(caio, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'oi' })).statusCode).toBe(404);
    expect((await pedir(fora, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).statusCode).toBe(404);
    const vista = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json();
    expect(vista.itens.every((m: { podeApagar: boolean }) => m.podeApagar)).toBe(true);
  });

  it('lista só as conversas que posso abrir', async () => {
    const daBia = (await pedir(bia, 'GET', `/igrejas/${igreja}/conversas`)).json().itens;
    const nomes = daBia.map((c: { ministerio: string }) => c.ministerio);
    expect(nomes[0]).toBe('Banda da noite');
    expect(nomes).not.toContain('Infantil');
    expect(daBia[0].ultima.texto).toBe('E a afinação em Ré');
    const doLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/conversas`)).json().itens;
    expect(doLider.map((c: { ministerio: string }) => c.ministerio)).toEqual(expect.arrayContaining(['Banda da noite', 'Infantil']));
    expect(doLider[0].ministerio).toBe('Banda da noite');
  });

  it('busca as que chegaram depois e pagina', async () => {
    const todas = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens;
    const depois = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa?depois=${todas[0].id}`)).json();
    expect(depois.itens.map((m: { texto: string }) => m.texto)).toEqual(['E a afinação em Ré']);
    expect(depois.antes).toBeNull();
  });

  it('apaga: autora sim, outra pessoa não, liderança sim', async () => {
    const [primeira, segunda] = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens;
    expect((await pedir(bia, 'DELETE', `/igrejas/${igreja}/conversa/${primeira.id}`)).statusCode).toBe(404);
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${primeira.id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/conversa/${segunda.id}`)).statusCode).toBe(204);
    const agora = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens;
    expect(agora.map((m: { texto: string | null; apagada: boolean }) => [m.texto, m.apagada])).toEqual([[null, true], [null, true]]);
  });

  it('aceita o resumo do encontro (até 2000 letras) e barra acima disso', async () => {
    const longo = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'a'.repeat(1800) }));
    expect(longo.statusCode).toBe(201);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'a'.repeat(2001) })).statusCode).toBe(400);
  });
});
