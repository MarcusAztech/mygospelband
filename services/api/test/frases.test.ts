import { randomUUID } from 'node:crypto';
import { type NivelOuvido, RodadaFrases } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { escalaDoTom } from '../src/conteudo/escalas.js';
import { montarRodadaDeFrases } from '../src/conteudo/frases.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const frases = (nivel: NivelOuvido) => Array.from({ length: 120 }, (_, i) => RodadaFrases.parse(montarRodadaDeFrases(i * 7919, nivel))).flatMap((r) => r.frases);
const saltos = (notas: { midi: number }[]) => notas.slice(1).map((n, i) => Math.abs(n.midi - notas[i]!.midi));

describe('frases para repetir de ouvido', () => {
  it('a mesma semente dá a mesma rodada: cinco frases, sem repetir nenhuma', () => {
    expect(montarRodadaDeFrases(42, 3)).toEqual(montarRodadaDeFrases(42, 3));
    for (let i = 0; i < 60; i++) for (const nivel of [1, 2, 3] as const) {
      const ditas = montarRodadaDeFrases(i, nivel).frases.map((f) => JSON.stringify(f.notas));
      expect(new Set(ditas).size).toBe(5);
    }
  });
  it('cada nível tem mais notas e saltos maiores', () => {
    expect([1, 2, 3].map((n) => frases(n as NivelOuvido)[0]!.notas.length)).toEqual([3, 4, 5]);
    const maior = [1, 2, 3].map((n) => Math.max(...frases(n as NivelOuvido).flatMap((f) => saltos(f.notas))));
    expect(maior[0]).toBeLessThanOrEqual(4);
    expect(maior[1]).toBeGreaterThan(maior[0]!);
    expect(maior[2]).toBeGreaterThan(maior[1]!);
  });
  it('nunca repete a nota em seguida, nem a oitava dela: o microfone não saberia separar', () => {
    for (const nivel of [1, 2, 3] as const) for (const { notas } of frases(nivel)) for (const s of saltos(notas)) expect(s % 12).not.toBe(0);
  });
  it('fica no tom, com o nome certo de cada nota, e numa região que se canta', () => {
    for (const nivel of [1, 2, 3] as const) for (const { tom, notas } of frases(nivel)) {
      const escala = escalaDoTom(tom, 'completa', 'teclado')!.notas;
      for (const { midi, nome } of notas) {
        expect(escala.find((n) => n.classe === midi % 12)?.nome).toBe(nome);
        expect(midi).toBeGreaterThanOrEqual(53);
        expect(midi).toBeLessThanOrEqual(79);
      }
    }
  });
  it('a frase descansa numa nota do acorde do tom, e só o difícil traz tom menor', () => {
    for (const nivel of [1, 2, 3] as const) for (const { tom, notas } of frases(nivel)) {
      const escala = escalaDoTom(tom, 'completa', 'teclado')!.notas;
      expect([1, 3, 5]).toContain(escala.find((n) => n.classe === notas.at(-1)!.midi % 12)!.grau);
    }
    const menores = [1, 2, 3].map((n) => frases(n as NivelOuvido).some((f) => f.tom.endsWith('m')));
    expect(menores).toEqual([false, false, true]);
  });
  it('diz o tom por extenso', () => {
    for (const { tom, tomFalado } of frases(3)) expect(tomFalado).toMatch(tom.endsWith('m') ? /^(Dó|Ré|Mi|Fá|Sol|Lá|Si)[#♭]? menor$/ : / maior$/);
  });
});

describe.skipIf(!temBanco)('frases para repetir de ouvido na API', () => {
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
    expect((await app.inject({ url: '/v1/frases/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `frases-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const nivel = async (q = '') => RodadaFrases.parse((await app.inject({ url: `/v1/frases/rodada${q}`, headers })).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'frases', nota, nivel: 1 } })).statusCode).toBe(201);
    }
    expect(await nivel()).toBe(2);
  });
});
