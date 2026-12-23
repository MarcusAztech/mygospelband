import { randomUUID } from 'node:crypto';
import { RodadaIntervalos, type NivelOuvido, type PerguntaIntervalo } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { entreNotas, montarRodadaDeIntervalos } from '../src/conteudo/intervalos.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const muitas = (nivel: NivelOuvido) => Array.from({ length: 120 }, (_, i) => RodadaIntervalos.parse(montarRodadaDeIntervalos(i * 7919, nivel)));
const perguntas = (nivel: NivelOuvido) => muitas(nivel).flatMap((r) => r.perguntas);
const certa = (p: PerguntaIntervalo) => p.opcoes[p.certa]!.semitons;

describe('distância entre duas notas', () => {
  it('a mesma semente dá a mesma rodada, com oito perguntas', () => {
    expect(montarRodadaDeIntervalos(42, 2)).toEqual(montarRodadaDeIntervalos(42, 2));
    for (const r of muitas(3)) expect(r.perguntas).toHaveLength(8);
  });
  it('cada opção aparece uma vez, da menor distância para a maior, e a certa está entre elas', () => {
    for (const nivel of [1, 2, 3] as const) for (const p of perguntas(nivel)) {
      const s = p.opcoes.map((o) => o.semitons);
      expect(s).toEqual([...new Set(s)].sort((a, b) => a - b));
      expect(s).toHaveLength(nivel === 1 ? 3 : 4);
      expect(certa(p)).toBeDefined();
    }
  });
  it('o fácil só sobe e usa distâncias que não se confundem; o normal também desce; o difícil toca as duas juntas', () => {
    expect(new Set(perguntas(1).map((p) => p.sentido))).toEqual(new Set(['sobe']));
    for (const p of perguntas(1)) for (const [i, o] of p.opcoes.entries()) if (i) expect(o.semitons - p.opcoes[i - 1]!.semitons).toBeGreaterThan(1);
    expect(new Set(perguntas(2).map((p) => p.sentido))).toEqual(new Set(['sobe', 'desce']));
    expect(new Set(perguntas(3).map((p) => p.sentido))).toEqual(new Set(['sobe', 'desce', 'juntas']));
    expect(new Set(perguntas(3).map(certa)).size).toBe(12);
  });
  it('não repete a mesma resposta em seguida, e tudo cabe na região em que o celular soa bem', () => {
    for (const nivel of [1, 2, 3] as const) for (const { perguntas: ps } of muitas(nivel)) {
      for (const [i, p] of ps.entries()) {
        if (i) expect(certa(p)).not.toBe(certa(ps[i - 1]!));
        for (const { semitons } of p.opcoes) {
          const outra = p.base + (p.sentido === 'desce' ? -semitons : semitons);
          expect(Math.min(p.base, outra)).toBeGreaterThanOrEqual(48);
          expect(Math.max(p.base, outra)).toBeLessThanOrEqual(76);
        }
      }
    }
  });
  it('escreve as notas do jeito certo: a letra acompanha o nome da distância', () => {
    expect(entreNotas(60, 4)).toEqual(['Dó', 'Mi']);
    expect(entreNotas(60, 3)).toEqual(['Dó', 'Mi♭']);
    expect(entreNotas(59, 4)).toEqual(['Si', 'Ré#']);
    expect(entreNotas(60, 6)).toEqual(['Dó', 'Fá#']);
    expect(entreNotas(65, 6)).toEqual(['Fá', 'Si']);
    expect(entreNotas(65, -6)).toEqual(['Fá', 'Si']);
    expect(entreNotas(64, -3)).toEqual(['Mi', 'Dó#']);
    expect(entreNotas(60, -1)).toEqual(['Dó', 'Si']);
    expect(entreNotas(60, 12)).toEqual(['Dó', 'Dó']);
  });
  it('manda o nome das duas notas, o mesmo da explicação, para o desenho no instrumento', () => {
    for (const nivel of [1, 2, 3] as const) for (const p of perguntas(nivel)) expect(p.explicacao).toContain(`: de ${p.nomes![0]} a ${p.nomes![1]}.`);
  });
  it('explica com o nome, as notas e um jeito de lembrar', () => {
    const p = perguntas(1).find((x) => certa(x) === 7)!;
    expect(p.explicacao).toMatch(/^Era uma quinta: de .+ a .+\. .+\.$/);
  });
});

describe.skipIf(!temBanco)('distância entre notas na API', () => {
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
    expect((await app.inject({ url: '/v1/intervalos/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `intervalos-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const nivel = async (q = '') => RodadaIntervalos.parse((await app.inject({ url: `/v1/intervalos/rodada${q}`, headers })).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'intervalos', nota, nivel: 1 } })).statusCode).toBe(201);
    }
    expect(await nivel()).toBe(2);
  });
});
