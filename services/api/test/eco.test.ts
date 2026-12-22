import { randomUUID } from 'node:crypto';
import { inicios, MEDIDA_RITMO, type NivelOuvido, RodadaEco } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeEco } from '../src/conteudo/ritmo.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const rodadas = (nivel: NivelOuvido) => Array.from({ length: 120 }, (_, i) => RodadaEco.parse(montarRodadaDeEco(i, nivel)));

describe('ritmos para repetir', () => {
  it('a mesma semente dá a mesma rodada: cinco ritmos que soam diferentes', () => {
    expect(montarRodadaDeEco(7, 2)).toEqual(montarRodadaDeEco(7, 2));
    for (const nivel of [1, 2, 3] as const) for (const { ritmos } of rodadas(nivel)) {
      expect(new Set(ritmos.map((r) => `${r.compasso} ${r.compassos.map((c) => inicios(c).join()).join('|')}`)).size).toBe(5);
    }
  });
  it('todo compasso fecha a conta, e a frase começa no 1: sem isso a pessoa não acha onde entrar', () => {
    for (const nivel of [1, 2, 3] as const) for (const { ritmos } of rodadas(nivel)) for (const { compasso, compassos } of ritmos) {
      for (const c of compassos) expect(c.reduce((s, f) => s + f.dura, 0)).toBe(MEDIDA_RITMO[compasso].compasso);
      expect(inicios(compassos[0]!)[0]).toBe(0);
    }
  });
  it('um compasso por vez até o difícil, que termina com dois seguidos e um 6/8', () => {
    for (const nivel of [1, 2] as const) for (const { ritmos } of rodadas(nivel)) expect(ritmos.map((r) => [r.compasso, r.compassos.length])).toEqual(Array(5).fill(['4/4', 1]));
    for (const { ritmos } of rodadas(3)) expect(ritmos.map((r) => [r.compasso, r.compassos.length])).toEqual([['4/4', 1], ['4/4', 1], ['4/4', 2], ['6/8', 1], ['4/4', 2]]);
  });
});

describe.skipIf(!temBanco)('ritmos para repetir na API', () => {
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
    expect((await app.inject({ url: '/v1/eco/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `eco-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const nivel = async (q = '') => RodadaEco.parse((await app.inject({ url: `/v1/eco/rodada${q}`, headers })).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'eco', nota, nivel: 1 } })).statusCode).toBe(201);
    }
    expect(await nivel()).toBe(2);
  });
});
