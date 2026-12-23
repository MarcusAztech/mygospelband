import { randomUUID } from 'node:crypto';
import { aniversarioValido, descreverAniversario, diasAteAniversario, quandoFazAniversario } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

/** "MM-DD" de daqui a n dias, no dia de Brasília. */
const daquiA = (n: number) => {
  const l = new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000);
  return `${String(l.getUTCMonth() + 1).padStart(2, '0')}-${String(l.getUTCDate()).padStart(2, '0')}`;
};

describe('contas do aniversário', () => {
  it('valida dia e mês', () => {
    expect(aniversarioValido('03-12')).toBe(true);
    expect(aniversarioValido('02-29')).toBe(true);
    expect(aniversarioValido('02-30')).toBe(false);
    expect(aniversarioValido('13-01')).toBe(false);
    expect(aniversarioValido('3-12')).toBe(false);
  });
  it('conta os dias no fuso de Brasília e vira o ano', () => {
    // 22/12/2026 às 01h UTC ainda é 21/12 em Brasília.
    expect(diasAteAniversario('12-21', new Date('2026-12-22T01:00:00Z'))).toBe(0);
    expect(diasAteAniversario('12-22', new Date('2026-12-22T01:00:00Z'))).toBe(1);
    expect(diasAteAniversario('01-01', new Date('2026-12-31T15:00:00Z'))).toBe(1);
    expect(diasAteAniversario('12-30', new Date('2026-12-31T15:00:00Z'))).toBe(364);
  });
  it('29 de fevereiro cai em 28 nos anos comuns', () => {
    expect(diasAteAniversario('02-29', new Date('2027-02-28T15:00:00Z'))).toBe(0);
    expect(diasAteAniversario('02-29', new Date('2028-02-28T15:00:00Z'))).toBe(1);
  });
  it('descreve em português', () => {
    expect(descreverAniversario('03-12')).toBe('12 de março');
    expect([0, 1, 5].map(quandoFazAniversario)).toEqual(['Hoje', 'Amanhã', 'Em 5 dias']);
  });
});

describe.skipIf(!temBanco)('aniversariantes da igreja', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'PUT' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let estranho: string; let igreja: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `niver-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `niver-ana-${rodada}@exemplo.com`);
    bia = await logar(app, enviador, `niver-bia-${rodada}@exemplo.com`);
    estranho = await logar(app, enviador, `niver-fora-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Niver ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
  });
  afterAll(async () => { await fechar?.(); });

  it('cada um marca o seu; data inválida é recusada; aparece no /eu', async () => {
    expect((await pedir(ana, 'PUT', '/eu/aniversario', { aniversario: '02-30' })).statusCode).toBe(400);
    expect((await pedir(ana, 'PUT', '/eu/aniversario', { aniversario: daquiA(0) })).statusCode).toBe(200);
    await pedir(bia, 'PUT', '/eu/aniversario', { aniversario: daquiA(10) });
    expect((await pedir(ana, 'GET', '/eu')).json().usuario.aniversario).toBe(daquiA(0));
  });

  it('lista do mais perto ao mais longe, respeita os dias e quem esconde', async () => {
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/aniversariantes?dias=30`);
    expect(r.statusCode).toBe(200);
    expect(r.json().itens.map((i: { emDias: number }) => i.emDias)).toEqual([0, 10]);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/aniversariantes?dias=0`)).json().itens).toHaveLength(1);
    await pedir(bia, 'PUT', '/eu/aniversario', { aniversario: null });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/aniversariantes`)).json().itens).toHaveLength(1);
  });

  it('filtra por ministério', async () => {
    await pedir(bia, 'PUT', '/eu/aniversario', { aniversario: daquiA(5) });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idBia = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Coral' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: membros.find((m) => m.usuarioId === idBia)!.id, instrumentos: ['voz'] }] });
    const r = (await pedir(ana, 'GET', `/igrejas/${igreja}/aniversariantes?dias=30&ministerio=${min}`)).json();
    expect(r.itens.map((i: { usuarioId: string }) => i.usuarioId)).toEqual([idBia]);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/aniversariantes?dias=30`)).json().itens).toHaveLength(2);
  });

  it('quem não é da igreja não vê', async () => {
    expect((await pedir(estranho, 'GET', `/igrejas/${igreja}/aniversariantes`)).statusCode).toBe(404);
  });
});
