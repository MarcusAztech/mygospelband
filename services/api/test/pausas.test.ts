import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

import { fraseDaPausa } from '@mgb/contratos';

describe('frase da pausa', () => {
  const agora = new Date('2026-12-23T15:00:00Z');
  it('diz quando volta e quando começa', () => {
    expect(fraseDaPausa({ de: '2026-12-20T03:00:00Z', ate: '2026-12-26T03:00:00Z' }, agora)).toBe('De pausa até 26/12 (volta em 3 dias)');
    expect(fraseDaPausa({ de: '2026-12-20T03:00:00Z', ate: '2027-01-20T03:00:00Z' }, agora)).toBe('De pausa até 20/01');
    expect(fraseDaPausa({ de: '2026-12-25T03:00:00Z', ate: '2027-01-10T03:00:00Z' }, agora)).toBe('De pausa de 25/12 a 10/01 (começa em 2 dias)');
    expect(fraseDaPausa({ de: '2027-01-15T03:00:00Z', ate: '2027-01-30T03:00:00Z' }, agora)).toBe('De pausa de 15/01 a 30/01');
  });
});

describe.skipIf(!temBanco)('quem está de pausa no ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('separa quem está de pausa agora de quem vai entrar, e ignora folgas curtas', async () => {
    const conta = (n: string) => logar(app, enviador, `pz-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia, caio] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Pausa ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    await pedir(ana, 'PUT', '/eu/nome', { nome: 'Ana Lima' });
    await pedir(bia, 'PUT', '/eu/nome', { nome: 'Bia Rocha' });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mAna, mBia, mCaio] = [await membro(ana), await membro(bia), await membro(caio)];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Noite' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [mAna, mBia, mCaio].map((membroId) => ({ membroId, instrumentos: ['voz'] })) });
    const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    await pedir(ana, 'POST', `/igrejas/${igreja}/indisponibilidades`, { inicio: dia(-3), fim: dia(10) });
    await pedir(bia, 'POST', `/igrejas/${igreja}/indisponibilidades`, { inicio: dia(5), fim: dia(20) });
    await pedir(caio, 'POST', `/igrejas/${igreja}/indisponibilidades`, { inicio: dia(2), fim: dia(4) });
    const url = `/igrejas/${igreja}/ministerios/${min}/pausas`;
    expect((await pedir(ana, 'GET', url)).statusCode).toBe(403);
    const r = (await pedir(lider, 'GET', url)).json();
    expect(r.agora.map((p: { membroId: string }) => p.membroId)).toEqual([mAna]);
    expect(r.agora[0].nome).toBe('Ana Lima');
    expect(r.vem.map((p: { membroId: string }) => p.membroId)).toEqual([mBia]);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${randomUUID()}/pausas`)).statusCode).toBe(404);
  });
});
