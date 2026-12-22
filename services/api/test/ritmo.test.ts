import { randomUUID } from 'node:crypto';
import { inicios, MEDIDA_RITMO, RodadaRitmo, TreinoDoDia, type FiguraRitmo } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeRitmo } from '../src/conteudo/ritmo.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const SEMENTES = Array.from({ length: 200 }, (_, i) => i);
const NIVEIS = [1, 2, 3] as const;
const escritos = (r: RodadaRitmo) => r.exercicios.flatMap((e) => (e.tipo === 'tocar' ? e.compassos : e.opcoes).map((figuras) => ({ e, figuras })));
const duracoes = (figuras: FiguraRitmo[]) => figuras.map((f) => f.dura);

describe('rodada de ritmo', () => {
  it.each(NIVEIS)('nível %i: todo compasso fecha a conta e tem nota para tocar', (nivel) => {
    for (const semente of SEMENTES) {
      const rodada = RodadaRitmo.parse(montarRodadaDeRitmo(semente, nivel));
      expect(rodada.nivel).toBe(nivel);
      expect(rodada.exercicios.map((e) => e.tipo)).toEqual(['ouvir', 'tocar', 'tocar', 'ouvir', 'tocar', 'tocar']);
      for (const { e, figuras } of escritos(rodada)) {
        expect(duracoes(figuras).reduce((a, b) => a + b, 0)).toBe(MEDIDA_RITMO[e.compasso].compasso);
        expect(inicios(figuras).length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('em "ouvir", as três opções soam diferentes: as notas não começam nos mesmos lugares', () => {
    for (const nivel of NIVEIS) for (const semente of SEMENTES) {
      for (const e of montarRodadaDeRitmo(semente, nivel).exercicios) {
        if (e.tipo === 'ouvir') expect(new Set(e.opcoes.map((o) => inicios(o).join())).size).toBe(3);
      }
    }
  });

  it('cada nível só traz as figuras dele, e a novidade dele aparece em todo exercício de tocar', () => {
    const tem = (nivel: 1 | 2 | 3) => new Set(SEMENTES.flatMap((s) => escritos(montarRodadaDeRitmo(s, nivel)).flatMap(({ figuras }) => duracoes(figuras))));
    expect([...tem(1)].sort((a, b) => a - b)).toEqual([4, 8]);
    expect([...tem(2)].sort((a, b) => a - b)).toEqual([2, 4, 6, 8]);
    for (const semente of SEMENTES) {
      const tocar = (nivel: 2 | 3) => montarRodadaDeRitmo(semente, nivel).exercicios.flatMap((e) => (e.tipo === 'tocar' ? [{ e, figuras: e.compassos.flat() }] : []));
      for (const { figuras } of tocar(2)) expect(duracoes(figuras)).toContain(2);
      for (const { e, figuras } of tocar(3)) {
        const lugares = inicios(figuras);
        const { tempo } = MEDIDA_RITMO[e.compasso];
        // Semicolcheia, 6/8, ou um tempo em que nada começa na cabeça e algo começa depois dela.
        const contratempo = lugares.some((l) => l % tempo !== 0 && !lugares.includes(l - (l % tempo)));
        expect(e.compasso === '6/8' || duracoes(figuras).includes(1) || contratempo).toBe(true);
      }
    }
  });

  it('toda rodada difícil tem 6/8, e nas outras ele não aparece', () => {
    for (const semente of SEMENTES) {
      expect(montarRodadaDeRitmo(semente, 3).exercicios.filter((e) => e.compasso === '6/8').length).toBe(2);
      for (const n of [1, 2] as const) expect(montarRodadaDeRitmo(semente, n).exercicios.every((e) => e.compasso !== '6/8')).toBe(true);
    }
  });

  it('a primeira nota do exercício cai no 1, menos no difícil', () => {
    for (const n of [1, 2] as const) for (const s of SEMENTES) {
      for (const e of montarRodadaDeRitmo(s, n).exercicios) if (e.tipo === 'tocar') expect(e.compassos[0]![0]!.pausa).toBe(false);
    }
  });

  it('os exercícios da rodada não se repetem, e a mesma semente dá a mesma rodada', () => {
    for (const n of NIVEIS) for (const s of SEMENTES) {
      const tocar = montarRodadaDeRitmo(s, n).exercicios.flatMap((e) => (e.tipo === 'tocar' ? [JSON.stringify(e.compassos)] : []));
      expect(new Set(tocar).size).toBe(4);
    }
    expect(montarRodadaDeRitmo(7, 2)).toEqual(montarRodadaDeRitmo(7, 2));
    expect(montarRodadaDeRitmo(7, 2)).not.toEqual(montarRodadaDeRitmo(8, 2));
  });
});

describe.skipIf(!temBanco)('ritmo pela API', () => {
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

  it('o nível sobe com as notas de ritmo, sem misturar com as de ouvido, e conta no dia', async () => {
    expect((await app.inject({ url: '/v1/ritmo/rodada' })).statusCode).toBe(401);
    const ana = await logar(app, enviador, `ritmo-${randomUUID().slice(0, 8)}@exemplo.com`);
    const nivel = async (q = '') => RodadaRitmo.parse((await pedir(ana, 'GET', `/ritmo/rodada${q}`)).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    expect((await pedir(ana, 'GET', '/ritmo/rodada?nivel=4')).statusCode).toBe(400);
    for (let i = 0; i < 2; i++) await pedir(ana, 'POST', '/praticas-livres', { tipo: 'ouvido', nivel: 1, nota: 100 });
    expect(await nivel()).toBe(1);
    for (let i = 0; i < 2; i++) {
      const r = await pedir(ana, 'POST', '/praticas-livres', { tipo: 'ritmo', nivel: 1, nota: 100 });
      expect([r.statusCode, r.json()]).toEqual([201, { nota: 100, minutos: 4 }]);
    }
    expect(await nivel()).toBe(2);
    expect(TreinoDoDia.parse((await pedir(ana, 'GET', '/treino-do-dia')).json()).minutosFeitos).toBe(18);
    // Prática livre não dá conquista de nota.
    expect((await pedir(ana, 'GET', '/conquistas')).json().itens.filter((x: { ganha: boolean }) => x.ganha)).toEqual([]);
  });
});
