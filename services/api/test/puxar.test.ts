import { randomUUID } from 'node:crypto';
import { RodadaPuxar } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDePuxar } from '../src/conteudo/puxar.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const musica = (titulo: string, bpm: number | null, compasso: string | null = '4/4') => ({ titulo, bpm, compasso });
const DO_CULTO = [musica('Uma', 72), musica('Outra', 78, '6/8'), musica('Mais uma', 128), musica('Quarta', 90, '3/4'), musica('Quinta', 72)];

describe('puxar a música', () => {
  it('a mesma semente dá a mesma rodada; outra semente troca as músicas', () => {
    expect(montarRodadaDePuxar(DO_CULTO, 42, 1)).toEqual(montarRodadaDePuxar(DO_CULTO, 42, 1));
    const primeiras = new Set(Array.from({ length: 50 }, (_, s) => montarRodadaDePuxar(DO_CULTO, s * 7919, 1).itens[0]!.titulo));
    expect(primeiras.size).toBe(DO_CULTO.length);
  });
  it('usa quatro músicas do culto sem repetir e, se faltam, completa com andamentos comuns', () => {
    for (let s = 0; s < 50; s++) {
      const { itens } = RodadaPuxar.parse(montarRodadaDePuxar(DO_CULTO, s, 1));
      expect(itens).toHaveLength(4);
      expect(new Set(itens.map((i) => i.titulo)).size).toBe(4);
      const poucas = RodadaPuxar.parse(montarRodadaDePuxar([musica('Uma', 72), musica('Uma', 72)], s, 1)).itens;
      expect(poucas.map((i) => i.titulo)).toEqual(['Uma', null, null, null]);
      expect(new Set(poucas.map((i) => i.bpm)).size).toBe(4);
    }
  });
  it('deixa de fora música sem andamento, lenta ou rápida demais e a de pulso desigual', () => {
    const ruins = [musica('Sem', null), musica('Lenta', 40), musica('Correria', 190), musica('Sete', 100, '7/8'), musica('Boa', 78, '6/8')];
    const { itens } = montarRodadaDePuxar(ruins, 1, 1);
    expect(itens.map((i) => i.titulo)).toEqual(['Boa', null, null, null]);
    expect(itens[0]).toMatchObject({ bpm: 78, compasso: '6/8', pulsos: 2 });
  });
  it('fácil ouve antes, normal ouve e depois vem outra música no meio, difícil não ouve', () => {
    for (let s = 0; s < 50; s++) {
      expect(montarRodadaDePuxar(DO_CULTO, s, 1).itens.every((i) => i.ouvir && i.noMeio === null)).toBe(true);
      // Um andamento quase igual no meio não atrapalharia a memória.
      expect(montarRodadaDePuxar(DO_CULTO, s, 2).itens.every((i) => i.ouvir && Math.abs(i.noMeio! - i.bpm) >= 12)).toBe(true);
      expect(montarRodadaDePuxar(DO_CULTO, s, 3).itens.every((i) => !i.ouvir && i.noMeio === null)).toBe(true);
    }
  });
});

describe.skipIf(!temBanco)('puxar a música na API', () => {
  const enviador = new EnviadorMemoria();
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });
  it('pede login, segue o nível da pessoa e guarda a prática', async () => {
    expect((await app.inject({ url: '/v1/puxar/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `puxar-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const nivel = async (q = '') => RodadaPuxar.parse((await app.inject({ url: `/v1/puxar/rodada${q}`, headers })).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    expect((await app.inject({ url: '/v1/puxar/rodada?nivel=4', headers })).statusCode).toBe(400);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'puxar', nota, nivel: 1 } })).statusCode).toBe(201);
    }
    expect(await nivel()).toBe(2);
  });
});
