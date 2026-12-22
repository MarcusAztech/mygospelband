import { randomUUID } from 'node:crypto';
import { LINHA_DE_BAIXO, midiEscrito, nomeEscrito, RodadaLeitura, TreinoDoDia, type NotaEscrita } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeLeitura } from '../src/conteudo/leitura.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const SEMENTES = Array.from({ length: 200 }, (_, i) => i);
const NIVEIS = [1, 2, 3] as const;
const nota = (passo: number, acidente: NotaEscrita['acidente'] = 0): NotaEscrita => ({ passo, acidente });

describe('nota escrita', () => {
  it('vira a tecla certa: Dó central, linhas das duas claves e acidentes', () => {
    expect([midiEscrito(nota(28)), nomeEscrito(nota(28))]).toEqual([60, 'Dó']);
    // A linha de baixo é Mi (64) na clave de sol e Sol (43) na de fá.
    expect([midiEscrito(nota(LINHA_DE_BAIXO.sol)), midiEscrito(nota(LINHA_DE_BAIXO.fa))]).toEqual([64, 43]);
    // Segunda linha da clave de sol: Sol. Quarta linha da clave de fá: Fá.
    expect([nomeEscrito(nota(LINHA_DE_BAIXO.sol + 2)), nomeEscrito(nota(LINHA_DE_BAIXO.fa + 6))]).toEqual(['Sol', 'Fá']);
    expect([midiEscrito(nota(31, 1)), nomeEscrito(nota(31, 1))]).toEqual([66, 'Fá#']);
    expect([midiEscrito(nota(34, -1)), nomeEscrito(nota(34, -1))]).toEqual([70, 'Si♭']);
  });
});

describe('rodada de leitura', () => {
  it.each(NIVEIS)('nível %i: seis exercícios, dois de dar o nome e quatro de tocar', (nivel) => {
    for (const s of SEMENTES) {
      const r = RodadaLeitura.parse(montarRodadaDeLeitura(s, nivel));
      expect(r.nivel).toBe(nivel);
      expect(r.exercicios.map((e) => e.tipo)).toEqual(['nomear', 'tocar', 'tocar', 'nomear', 'tocar', 'tocar']);
      for (const e of r.exercicios) {
        if (e.tipo === 'nomear') {
          expect(new Set(e.opcoes).size).toBe(4);
          expect(e.opcoes).toContain(nomeEscrito(e.nota));
        } else {
          // O mesmo lugar da pauta não volta: o acidente valeria até o fim do compasso e confundiria.
          expect(new Set(e.notas.map((n) => n.passo)).size).toBe(4);
        }
      }
    }
  });
  it('cada nível traz o que é dele: claves, alcance e acidentes', () => {
    const tudo = (nivel: 1 | 2 | 3) => SEMENTES.flatMap((s) => montarRodadaDeLeitura(s, nivel).exercicios.flatMap((e) => (e.tipo === 'tocar' ? e.notas : [e.nota]).map((n) => ({ ...n, clave: e.clave }))));
    const alcance = (l: { passo: number }[]) => [Math.min(...l.map((x) => x.passo)), Math.max(...l.map((x) => x.passo))];
    const [um, dois, tres] = [tudo(1), tudo(2), tudo(3)];
    expect(um.every((n) => n.clave === 'sol' && n.acidente === 0)).toBe(true);
    expect(alcance(um)).toEqual([28, 32]);
    expect(dois.every((n) => n.acidente === 0)).toBe(true);
    expect(alcance(dois.filter((n) => n.clave === 'sol'))).toEqual([28, 35]);
    expect(alcance(dois.filter((n) => n.clave === 'fa'))).toEqual([21, 28]);
    expect(alcance(tres.filter((n) => n.clave === 'sol'))).toEqual([26, 40]);
    expect(alcance(tres.filter((n) => n.clave === 'fa'))).toEqual([16, 30]);
    // Só acidente que cai numa tecla preta: nada de Mi♯ ou Dó♭.
    expect(tres.filter((n) => n.acidente !== 0).every((n) => [1, 3, 6, 8, 10].includes(midiEscrito(n) % 12))).toBe(true);
  });
  it('no difícil, todo exercício de tocar tem acidente; nos outros níveis as duas claves aparecem a partir do 2', () => {
    for (const s of SEMENTES) {
      for (const e of montarRodadaDeLeitura(s, 3).exercicios) if (e.tipo === 'tocar') expect(e.notas.filter((n) => n.acidente !== 0).length).toBeGreaterThanOrEqual(1);
      for (const n of [2, 3] as const) expect(new Set(montarRodadaDeLeitura(s, n).exercicios.map((e) => e.clave)).size).toBe(2);
    }
  });
  it('as notas de tocar andam perto umas das outras, mais perto no fácil', () => {
    const SALTO = { 1: 2, 2: 3, 3: 5 };
    for (const n of NIVEIS) for (const s of SEMENTES) for (const e of montarRodadaDeLeitura(s, n).exercicios) {
      if (e.tipo === 'tocar') e.notas.slice(1).forEach((x, i) => expect(Math.abs(x.passo - e.notas[i]!.passo)).toBeLessThanOrEqual(SALTO[n]));
    }
  });
  it('não repete exercício, e a mesma semente dá a mesma rodada', () => {
    for (const n of NIVEIS) for (const s of SEMENTES) {
      const l = montarRodadaDeLeitura(s, n).exercicios.map((e) => JSON.stringify(e.tipo === 'tocar' ? [e.clave, e.notas] : [e.clave, e.nota]));
      expect(new Set(l).size).toBe(6);
    }
    expect(montarRodadaDeLeitura(7, 2)).toEqual(montarRodadaDeLeitura(7, 2));
    expect(montarRodadaDeLeitura(7, 2)).not.toEqual(montarRodadaDeLeitura(8, 2));
  });
});

describe.skipIf(!temBanco)('leitura pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('o nível sobe com as notas de leitura, sem misturar com as de ritmo, e conta no dia', async () => {
    expect((await app.inject({ url: '/v1/leitura/rodada' })).statusCode).toBe(401);
    const ana = await logar(app, enviador, `leitura-${randomUUID().slice(0, 8)}@exemplo.com`);
    const nivel = async (q = '') => RodadaLeitura.parse((await pedir(ana, 'GET', `/leitura/rodada${q}`)).json()).nivel;
    expect([await nivel(), await nivel('?nivel=3')]).toEqual([1, 3]);
    expect((await pedir(ana, 'GET', '/leitura/rodada?nivel=4')).statusCode).toBe(400);
    for (let i = 0; i < 2; i++) await pedir(ana, 'POST', '/praticas-livres', { tipo: 'ritmo', nivel: 1, nota: 100 });
    expect(await nivel()).toBe(1);
    for (let i = 0; i < 2; i++) {
      const r = await pedir(ana, 'POST', '/praticas-livres', { tipo: 'leitura', nivel: 1, nota: 100 });
      expect([r.statusCode, r.json()]).toEqual([201, { nota: 100, minutos: 3 }]);
    }
    expect(await nivel()).toBe(2);
    expect(TreinoDoDia.parse((await pedir(ana, 'GET', '/treino-do-dia')).json()).minutosFeitos).toBe(14);
  });
});
