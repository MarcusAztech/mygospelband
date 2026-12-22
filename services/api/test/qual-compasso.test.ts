import { randomUUID } from 'node:crypto';
import { RodadaCompasso, type NivelOuvido, type PerguntaCompasso } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeCompasso } from '../src/conteudo/qual-compasso.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const rodadas = (nivel: NivelOuvido) => Array.from({ length: 80 }, (_, i) => RodadaCompasso.parse(montarRodadaDeCompasso(i * 7919, nivel)));
const perguntas = (nivel: NivelOuvido) => rodadas(nivel).flatMap((r) => r.perguntas);
const certo = (p: PerguntaCompasso) => p.opcoes[p.certa]!;
const PASSOS: Record<string, number> = { '3/4': 6, '4/4': 8, '6/8': 6, '5/4': 10, '7/8': 7 };

describe('qual é o compasso', () => {
  it('a mesma semente dá a mesma rodada, de seis trechos, com todos os compassos do nível', () => {
    expect(montarRodadaDeCompasso(42, 2)).toEqual(montarRodadaDeCompasso(42, 2));
    for (const nivel of [1, 2, 3] as const) for (const { perguntas: ps } of rodadas(nivel)) {
      expect(ps).toHaveLength(6);
      const doNivel = nivel === 3 ? ['3/4', '4/4', '6/8', '5/4', '7/8'] : ['3/4', '4/4', '6/8'];
      expect(new Set(ps.map((p) => certo(p).rotulo))).toEqual(new Set(doNivel));
      for (const p of ps) expect(p.opcoes.map((o) => o.rotulo)).toEqual(doNivel);
    }
  });
  it('cada opção são quatro compassos do tamanho certo, com o tempo 1 sempre marcado no grave', () => {
    for (const nivel of [1, 2, 3] as const) for (const p of perguntas(nivel)) for (const o of p.opcoes) {
      const n = PASSOS[o.rotulo]!;
      expect(o.passos).toBe(n * 4);
      for (const s of o.sons) expect(s.passo).toBeLessThan(o.passos);
      for (const um of [0, n, 2 * n, 3 * n]) {
        const nele = o.sons.filter((s) => s.passo === um);
        expect(nele.some((s) => s.notas.some((x) => x < 55))).toBe(true);
      }
      // O acorde muda de um compasso para o outro: é o que mostra onde ele começa.
      const grave = (c: number) => Math.min(...o.sons.filter((s) => s.passo === c * n).flatMap((s) => s.notas));
      expect(grave(0)).not.toBe(grave(1));
      expect(grave(1)).not.toBe(grave(2));
    }
  });
  it('3/4 e 6/8 têm o mesmo tamanho e a mesma velocidade: só o apoio diferencia', () => {
    for (const p of perguntas(1)) {
      const caixas = (r: string) => p.opcoes.find((o) => o.rotulo === r)!.sons.filter((s) => s.pecas.includes('caixa') && s.passo < 6).map((s) => s.passo);
      expect(caixas('3/4')).toEqual([2, 4]);
      expect(caixas('6/8')).toEqual([3]);
    }
  });
  it('o fácil tem bateria sempre; do normal em diante, às vezes é só o acorde dedilhado', () => {
    const comBateria = (p: PerguntaCompasso) => certo(p).sons.some((s) => s.pecas.length > 0);
    expect(perguntas(1).every(comBateria)).toBe(true);
    for (const nivel of [2, 3] as const) expect(new Set(perguntas(nivel).map(comBateria)).size).toBe(2);
  });
  it('explica como contar', () => {
    expect(perguntas(1).find((p) => certo(p).rotulo === '6/8')!.explicacao).toMatch(/^Era 6\/8.*UM, dois, três, QUATRO, cinco, seis/);
  });
});

describe.skipIf(!temBanco)('qual é o compasso na API', () => {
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
    expect((await app.inject({ url: '/v1/compasso/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `compasso-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const nivel = async (q = '') => RodadaCompasso.parse((await app.inject({ url: `/v1/compasso/rodada${q}`, headers })).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'compasso', nota, nivel: 1 } })).statusCode).toBe(201);
    }
    expect(await nivel()).toBe(2);
  });
});
