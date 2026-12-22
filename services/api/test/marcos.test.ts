import { fraseDoMarco, marcosDeMinisterio } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('marcosDeMinisterio', () => {
  const base = { usuarioId: randomUUID(), avatar: null, ministerioId: randomUUID(), ministerio: 'Banda da noite' };
  const agora = new Date('2026-12-22T15:00:00Z');

  it('conta os anos, ignora quem ainda não fez 1 ano e quem está longe', () => {
    const r = marcosDeMinisterio([
      { ...base, nome: 'Ana Souza', desde: new Date('2024-12-23T22:00:00Z') },
      { ...base, nome: 'Bia', desde: new Date('2025-12-22T22:00:00Z') },
      { ...base, nome: 'Caio', desde: new Date('2026-12-22T12:00:00Z') },
      { ...base, nome: 'Davi', desde: new Date('2025-01-20T22:00:00Z') },
    ], agora, 7);
    expect(r.map((m) => [m.nome, m.anos, m.emDias])).toEqual([['Bia', 1, 0], ['Ana Souza', 2, 1]]);
    expect(fraseDoMarco(r[1]!)).toBe('Ana completa 2 anos de Banda da noite amanhã.');
    expect(fraseDoMarco(r[0]!)).toBe('Bia completa 1 ano de Banda da noite hoje.');
  });

  it('virada do ano conta o ano de quando completa', () => {
    const r = marcosDeMinisterio([{ ...base, nome: 'Eva', desde: new Date('2025-01-02T22:00:00Z') }], agora, 14);
    expect(r).toMatchObject([{ anos: 2, emDias: 11 }]);
  });
});

describe.skipIf(!temBanco)('GET /marcos-ministerio', () => {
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

  it('quem tocou pela primeira vez há um ano aparece; aprendiz e recusa não contam', async () => {
    const conta = (n: string) => logar(app, enviador, `mc-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia] = [await conta('lider'), await conta('ana'), await conta('bia')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Marcos ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mAna, mBia] = [await membro(ana), await membro(bia)];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite' })).json().id;
    const umAno = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() - 364.5 * 86_400_000).toISOString(), ministerioId: min })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${umAno}/escala`, { membroId: mAna, funcao: 'Baixo' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${umAno}/escala`, { membroId: mBia, funcao: 'Voz', aprendiz: true });

    const r = await pedir(ana, 'GET', `/igrejas/${igreja}/marcos-ministerio?dias=7`);
    expect(r.statusCode).toBe(200);
    expect(r.json().itens).toMatchObject([{ ministerio: 'Banda da noite', anos: 1 }]);
    expect(r.json().itens).toHaveLength(1);
  });
});
