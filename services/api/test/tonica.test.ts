import { randomUUID } from 'node:crypto';
import { RodadaTonica, type NivelOuvido } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeTonica } from '../src/conteudo/tonica.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const muitas = (nivel: NivelOuvido) => Array.from({ length: 150 }, (_, i) => RodadaTonica.parse(montarRodadaDeTonica(i * 7919, nivel)));
const perguntas = (nivel: NivelOuvido) => muitas(nivel).flatMap((r) => r.perguntas);
const MAIOR = [0, 2, 4, 5, 7, 9, 11], MENOR = [0, 2, 3, 5, 7, 8, 11];
const classes = (p: { melodia: { nota: number }[] }) => [...new Set(p.melodia.map((n) => n.nota % 12))];

describe('achar o tom', () => {
  it('a mesma semente dá a mesma rodada, com seis perguntas em tons seguidos diferentes', () => {
    expect(montarRodadaDeTonica(42, 2)).toEqual(montarRodadaDeTonica(42, 2));
    for (const nivel of [1, 2, 3] as const) for (const { perguntas: ps } of muitas(nivel)) {
      expect(ps).toHaveLength(6);
      for (const [i, p] of ps.entries()) if (i) expect(p.tonica).not.toBe(ps[i - 1]!.tonica);
    }
  });
  it('a melodia só cabe num tom: a resposta nunca é questão de opinião', () => {
    for (const nivel of [1, 2, 3] as const) for (const p of perguntas(nivel)) {
      const cabem = Array.from({ length: 12 }, (_, t) => [[t, false, MAIOR], [t, true, MENOR]] as const).flat()
        .filter(([t, , escala]) => classes(p).every((c) => (escala as number[]).includes((c - t + 12) % 12)));
      expect(cabem.map(([t, menor]) => [t, menor])).toEqual([[p.tonica, p.menor]]);
      expect(classes(p)).toContain(p.tonica);
    }
  });
  it('no fácil a melodia descansa na tônica; no normal nem sempre; no difícil aparece tom menor', () => {
    expect(perguntas(1).every((p) => p.terminaNaTonica && !p.menor)).toBe(true);
    for (const { perguntas: ps } of muitas(2)) expect(ps.filter((p) => !p.terminaNaTonica).length).toBeGreaterThanOrEqual(3);
    expect(perguntas(2).some((p) => p.menor)).toBe(false);
    for (const { perguntas: ps, perguntaModo } of muitas(3)) { expect(ps.filter((p) => p.menor)).toHaveLength(3); expect(perguntaModo).toBe(true); }
    expect(muitas(2).some((r) => r.perguntaModo)).toBe(false);
    for (const nivel of [1, 2, 3] as const) for (const p of perguntas(nivel)) expect(p.terminaNaTonica).toBe(p.melodia.at(-1)!.nota % 12 === p.tonica);
  });
  it('as notas vêm uma depois da outra, na região da voz, e a frase cabe em doze segundos', () => {
    for (const nivel of [1, 2, 3] as const) for (const { melodia } of perguntas(nivel)) {
      expect(melodia[0]!.em).toBe(0);
      for (const [i, n] of melodia.entries()) if (i) expect(n.em).toBeCloseTo(melodia[i - 1]!.em + melodia[i - 1]!.dura, 5);
      const fim = melodia.at(-1)!;
      expect(fim.em + fim.dura).toBeLessThanOrEqual(12);
      expect(fim.dura).toBe(Math.max(...melodia.map((n) => n.dura)));
      const alturas = melodia.map((n) => n.nota);
      expect(Math.min(...alturas)).toBeGreaterThanOrEqual(50);
      expect(Math.max(...alturas)).toBeLessThanOrEqual(76);
    }
  });
  it('escreve o tom como na cifra e como se fala', () => {
    const nomes = new Map([1, 2, 3].flatMap((n) => perguntas(n as NivelOuvido)).map((p) => [`${p.tonica}${p.menor ? 'm' : ''}`, [p.tom, p.tomFalado]]));
    expect(nomes.get('7')).toEqual(['G', 'Sol maior']);
    expect(nomes.get('10')).toEqual(['Bb', 'Si♭ maior']);
    expect(nomes.get('4m')).toEqual(['Em', 'Mi menor']);
  });
  it('na mesma rodada, nenhuma melodia se repete', () => {
    for (const nivel of [1, 2, 3] as const) for (const { perguntas: ps } of muitas(nivel)) {
      expect(new Set(ps.map((p) => JSON.stringify([p.menor, p.melodia.map((n) => n.nota - p.melodia[0]!.nota)]))).size).toBe(6);
    }
  });
});

describe.skipIf(!temBanco)('achar o tom na API', () => {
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
    expect((await app.inject({ url: '/v1/tonica/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `tonica-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const nivel = async (q = '') => RodadaTonica.parse((await app.inject({ url: `/v1/tonica/rodada${q}`, headers })).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'tonica', nota, nivel: 1 } })).statusCode).toBe(201);
    }
    expect(await nivel()).toBe(2);
  });
});
