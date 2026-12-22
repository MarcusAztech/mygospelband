import { randomUUID } from 'node:crypto';
import { RodadaNumeros, type NivelOuvido } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeNumeros } from '../src/conteudo/numeros.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const NIVEIS = [1, 2, 3] as const;
const COMUM = { grave: 45, aguda: 62 };
const rodada = (nivel: NivelOuvido, semente = 1, musicas: { musica: string; tom: string }[] = [], voz: { grave: number; aguda: number } | null = null) =>
  RodadaNumeros.parse(montarRodadaDeNumeros(musicas, voz, semente, nivel));
const muitas = (nivel: NivelOuvido) => Array.from({ length: 100 }, (_, i) => rodada(nivel, i * 7919));

describe('cantar pelo número', () => {
  it('a mesma semente dá a mesma rodada: quatro frases diferentes', () => {
    expect(rodada(2, 42)).toEqual(rodada(2, 42));
    for (const nivel of NIVEIS) for (const { frases } of muitas(nivel)) {
      expect(frases).toHaveLength(4);
      expect(new Set(frases.map((f) => f.numeros.join())).size).toBe(4);
    }
  });
  it('fácil fica no 1, 3 e 5; normal vai do 1 ao 5; difícil usa também o 6 e o 7', () => {
    const usados = (nivel: NivelOuvido) => [...new Set(muitas(nivel).flatMap((r) => r.frases.flatMap((f) => f.numeros)))].sort();
    expect(usados(1)).toEqual([1, 3, 5]);
    expect(usados(2)).toEqual([1, 2, 3, 4, 5]);
    expect(usados(3)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it('cada número é a nota do tom, e o acorde da casa é 1, 3 e 5', () => {
    const passos = { C: [0, 2, 4, 5, 7, 9, 11], Am: [9, 11, 0, 2, 4, 5, 7] };
    for (const tom of ['C', 'Am'] as const) for (const nivel of NIVEIS) for (const f of rodada(nivel, 5, [{ musica: 'X', tom }]).frases.filter((x) => x.tom === tom)) {
      expect(f.notas.map((n) => n % 12)).toEqual(f.numeros.map((g) => passos[tom][g - 1]));
      expect(f.casa.map((n) => n % 12)).toEqual([0, 2, 4].map((i) => passos[tom][i]));
    }
  });
  it('o 7 fica logo abaixo do 1; os outros, do 1 para cima', () => {
    for (const nivel of NIVEIS) for (const { frases } of muitas(nivel)) for (const f of frases) for (const [i, n] of f.numeros.entries()) {
      if (n === 7) expect(f.notas[i]).toBeLessThan(f.casa[0]!); else expect(f.notas[i]).toBeGreaterThanOrEqual(f.casa[0]!);
    }
  });
  it('sem medida, tudo cabe na faixa comum', () => {
    for (const nivel of NIVEIS) for (const r of muitas(nivel)) {
      expect(r.medida).toBe(false);
      for (const f of r.frases) { expect(Math.min(...f.notas)).toBeGreaterThanOrEqual(COMUM.grave); expect(Math.max(...f.notas)).toBeLessThanOrEqual(COMUM.aguda); }
    }
  });
  it('com a voz medida, a frase fica dentro dela e longe das pontas quando dá', () => {
    for (const nivel of NIVEIS) for (const { frases, medida } of [rodada(nivel, 3, [], { grave: 57, aguda: 77 })]) {
      expect(medida).toBe(true);
      for (const f of frases) { expect(Math.min(...f.notas)).toBeGreaterThanOrEqual(59); expect(Math.max(...f.notas)).toBeLessThanOrEqual(74); }
    }
  });
  it('o tom vem das músicas dos cultos; o que não cabe na voz dá lugar a um tom comum', () => {
    expect(rodada(1, 9, [{ musica: 'Aurora', tom: 'D' }, { musica: 'Rio', tom: 'Em' }]).frases.map((f) => [f.musica, f.tomFalado])).toEqual(
      expect.arrayContaining([['Aurora', 'Ré maior'], ['Rio', 'Mi menor']]));
    // Uma voz de oito semitons só alcança o 1, 3 e 5 em dois tons: Dó e Dó#.
    const curta = rodada(1, 9, [{ musica: 'Alta', tom: 'G' }], { grave: 48, aguda: 56 });
    expect(curta.frases.every((f) => f.musica === null && Math.min(...f.notas) >= 48 && Math.max(...f.notas) <= 56)).toBe(true);
  });
  it('tom que o app não lê fica de fora', () => {
    expect(rodada(1, 1, [{ musica: 'Estranha', tom: 'H' }]).frases.every((f) => f.musica === null)).toBe(true);
  });
  it('voz curta demais para qualquer tom ainda tem treino', () => {
    expect(rodada(3, 1, [], { grave: 50, aguda: 57 }).frases).toHaveLength(4);
  });
});

describe.skipIf(!temBanco)('cantar pelo número na API', () => {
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
  it('pede login, usa a voz medida, segue o nível e guarda a prática', async () => {
    expect((await app.inject({ url: '/v1/numeros/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `numeros-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const ver = async (q = '') => RodadaNumeros.parse((await app.inject({ url: `/v1/numeros/rodada${q}`, headers })).json());
    expect(await ver()).toMatchObject({ nivel: 1, medida: false });
    expect((await ver('?nivel=3')).nivel).toBe(3);
    expect((await app.inject({ method: 'PUT', url: '/v1/eu/voz', headers, payload: { voz: { grave: 57, aguda: 77 } } })).statusCode).toBe(200);
    const medida = await ver();
    expect(medida.medida).toBe(true);
    expect(Math.min(...medida.frases.flatMap((f) => f.notas))).toBeGreaterThanOrEqual(57);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'numeros', nota, nivel: 1 } })).json()).toEqual({ nota, minutos: 2 });
    }
    expect((await ver()).nivel).toBe(2);
  });
});
