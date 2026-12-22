import { randomUUID } from 'node:crypto';
import { janelaDeRetorno, resumirNotas } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('regras do "como foi"', () => {
  it('abre depois do encontro e fecha em 14 dias', () => {
    const agora = new Date('2026-12-22T12:00:00Z');
    expect(janelaDeRetorno('2026-12-22T13:00:00Z', agora)).toBe('cedo');
    expect(janelaDeRetorno('2026-12-20T19:00:00Z', agora)).toBe('aberta');
    expect(janelaDeRetorno('2026-12-01T19:00:00Z', agora)).toBe('fechada');
  });
  it('resume as notas', () => {
    expect(resumirNotas([])).toEqual({ media: null, contagem: { 1: 0, 2: 0, 3: 0 } });
    expect(resumirNotas([3, 3, 2])).toEqual({ media: 2.7, contagem: { 1: 0, 2: 1, 3: 2 } });
  });
});

describe.skipIf(!temBanco)('como foi o encontro', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let caio: string; let fora: string;
  let igreja: string; let passado: string; let futuro: string; let antigo: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `rt-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, caio, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio'), await conta('fora')];
    igreja = (await app.inject({ method: 'POST', url: '/v1/igrejas', headers: { authorization: `Bearer ${lider}` }, payload: { nome: `Retornos ${rodada}` } })).json().id;
    await app.inject({ method: 'POST', url: '/v1/igrejas', headers: { authorization: `Bearer ${fora}` }, payload: { nome: `Outra ${rodada}` } });
    const post = (t: string, url: string, payload: object) => app.inject({ method: 'POST', url: `/v1${url}`, headers: { authorization: `Bearer ${t}` }, payload });
    const { codigo } = (await post(lider, `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await post(t, '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    passado = (await post(lider, `/igrejas/${igreja}/cultos`, { data: dia(-1) })).json().id;
    futuro = (await post(lider, `/igrejas/${igreja}/cultos`, { data: dia(2) })).json().id;
    antigo = (await post(lider, `/igrejas/${igreja}/cultos`, { data: dia(-20) })).json().id;
    for (const c of [passado, futuro, antigo]) {
      await post(lider, `/igrejas/${igreja}/cultos/${c}/escala`, { membroId: await membro(ana), funcao: 'Violão' });
      await post(lider, `/igrejas/${igreja}/cultos/${c}/escala`, { membroId: await membro(bia), funcao: 'Voz' });
    }
  });
  afterAll(async () => { await fechar?.(); });

  it('aparece como pendente para quem tocou', async () => {
    const r = (await pedir(ana, 'GET', `/igrejas/${igreja}/eu/sem-retorno`)).json();
    expect(r.itens.map((i: { cultoId: string }) => i.cultoId)).toEqual([passado]);
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/eu/sem-retorno`)).json().itens).toEqual([]);
  });

  it('quem tocou conta como foi e pode trocar', async () => {
    const r = await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${passado}/retorno`, { nota: 2, funcionou: '  A abertura  ', melhorar: '' });
    expect(r.statusCode).toBe(200);
    expect(r.json().retorno).toMatchObject({ nota: 2, funcionou: 'A abertura', melhorar: null });
    const de_novo = await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${passado}/retorno`, { nota: 3, funcionou: 'A abertura', melhorar: 'Passar som mais cedo' });
    expect(de_novo.json().retorno).toMatchObject({ nota: 3, melhorar: 'Passar som mais cedo' });
    await pedir(bia, 'PUT', `/igrejas/${igreja}/cultos/${passado}/retorno`, { nota: 2 });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/sem-retorno`)).json().itens).toEqual([]);
  });

  it('barra antes do encontro, depois de 14 dias e quem não tocou', async () => {
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${futuro}/retorno`, { nota: 3 })).statusCode).toBe(409);
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${antigo}/retorno`, { nota: 3 })).statusCode).toBe(409);
    const caioPode = (await pedir(caio, 'GET', `/igrejas/${igreja}/cultos/${passado}/retorno`)).json();
    expect(caioPode).toMatchObject({ podeContar: false, retorno: null });
    expect((await pedir(caio, 'PUT', `/igrejas/${igreja}/cultos/${passado}/retorno`, { nota: 1 })).statusCode).toBe(409);
    expect((await pedir(fora, 'PUT', `/igrejas/${igreja}/cultos/${passado}/retorno`, { nota: 1 })).statusCode).toBe(404);
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${passado}/retorno`, { nota: 4 })).statusCode).toBe(400);
  });

  it('a liderança vê o resumo; músico não vê o dos outros', async () => {
    const r = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${passado}/retornos`)).json();
    expect(r.resumo).toEqual({ responderam: 2, naEscala: 2, media: 2.5, contagem: { 1: 0, 2: 1, 3: 1 } });
    expect(r.itens.find((i: { nota: number }) => i.nota === 3).melhorar).toBe('Passar som mais cedo');
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/cultos/${passado}/retornos`)).statusCode).toBe(403);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/cultos/${passado}/retorno`)).json().retorno.nota).toBe(2);
  });
});
