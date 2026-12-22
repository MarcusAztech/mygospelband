import { randomUUID } from 'node:crypto';
import { type CompassoBatida, compassoDaBatida, InstrumentoBatida, VerBatidas } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { BATIDAS } from '../src/conteudo/batidas.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

/** Andamentos em que cada compasso aparece no culto: nenhum deles pode ficar sem batida. */
const ANDAMENTOS: Record<CompassoBatida, [number, number]> = { '4/4': [50, 150], '3/4': [60, 150], '6/8': [40, 80] };
const TEMPOS: Record<CompassoBatida, number> = { '4/4': 4, '3/4': 3, '6/8': 2 };

describe('batidas e levadas', () => {
  it('todo instrumento tem ao menos duas em cada compasso, e uma em qualquer andamento', () => {
    for (const instrumento of InstrumentoBatida.options) for (const [compasso, [de, ate]] of Object.entries(ANDAMENTOS)) {
      const dele = BATIDAS.filter((b) => b.instrumentos.includes(instrumento) && b.compasso === compasso);
      expect(dele.length, `${instrumento} ${compasso}`).toBeGreaterThanOrEqual(2);
      for (let bpm = de; bpm <= ate; bpm++) expect(dele.some((b) => b.bpmDe <= bpm && bpm <= b.bpmAte), `${instrumento} ${compasso} ${bpm}`).toBe(true);
    }
  });
  it('cada uma ocupa compassos inteiros, começa no tempo e tem peça só na bateria', () => {
    expect(new Set(BATIDAS.map((b) => b.id)).size).toBe(BATIDAS.length);
    for (const b of BATIDAS) {
      expect(b.tempos % TEMPOS[b.compasso], b.id).toBe(0);
      expect(b.golpes[0]!.tempo, b.id).toBe(0);
      expect(b.golpes.every((g) => g.tempo < b.tempos), b.id).toBe(true);
      expect(b.golpes.every((g) => !!g.peca === b.instrumentos.includes('bateria')), b.id).toBe(true);
      if (b.instrumentos.includes('bateria')) expect(b.instrumentos, b.id).toEqual(['bateria']);
    }
  });
  it('semicolcheia só até 80 por minuto, porque mais rápido o app não separa os golpes', () => {
    const finas = BATIDAS.filter((b) => b.compasso !== '6/8' && b.golpes.some((g) => !Number.isInteger(g.tempo * 2)));
    expect(finas.length).toBeGreaterThan(0);
    for (const b of finas) expect(b.bpmAte, b.id).toBeLessThanOrEqual(80);
  });
  it('duas batidas do mesmo instrumento nunca são iguais', () => {
    for (const i of InstrumentoBatida.options) {
      const desenhos = BATIDAS.filter((b) => b.instrumentos.includes(i)).map((b) => JSON.stringify([b.compasso, b.golpes]));
      expect(new Set(desenhos).size, i).toBe(desenhos.length);
    }
  });
  it('a bateria tem virada em cada compasso: três de levada, com prato na volta, e a virada no quarto', () => {
    const viradas = BATIDAS.filter((b) => b.id.startsWith('bateria-virada-'));
    expect(new Set(viradas.map((b) => b.compasso))).toEqual(new Set(['4/4', '3/4', '6/8']));
    for (const b of viradas) {
      const um = TEMPOS[b.compasso];
      expect(b.tempos, b.id).toBe(um * 4);
      const compasso = (n: number) => b.golpes.filter((g) => g.tempo >= n * um && g.tempo < (n + 1) * um).map((g) => [Math.round((g.tempo - n * um) * 12), g.peca]);
      expect(compasso(2), b.id).toEqual(compasso(1));
      expect(compasso(3), b.id).not.toEqual(compasso(1));
      expect(compasso(0)[0], b.id).toEqual([0, 'prato']);
      expect(compasso(3).filter(([, p]) => p === 'caixa').length, b.id).toBeGreaterThan(compasso(1).filter(([, p]) => p === 'caixa').length);
    }
  });
  it('2/4 conta como 4/4 e 12/8 como 6/8; o que o app não conta fica de fora', () => {
    expect(['4/4', '3/4', '6/8', '2/4', '12/8', '5/4', '7/8', null].map(compassoDaBatida)).toEqual(['4/4', '3/4', '6/8', '4/4', '6/8', null, null, '4/4']);
  });
});

describe.skipIf(!temBanco)('batidas pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('abre no instrumento da pessoa e no compasso e andamento da música do culto, mesmo sem tom, e a prática conta', async () => {
    expect((await app.inject({ url: '/v1/batidas' })).statusCode).toBe(401);
    const ana = await logar(app, enviador, `batida-${randomUUID().slice(0, 8)}@exemplo.com`);
    const ver = async (q = '') => VerBatidas.parse((await pedir(ana, 'GET', `/batidas${q}`)).json());
    const nada = await ver();
    expect(nada).toMatchObject({ instrumento: 'violao', compasso: '4/4', bpm: 72, musicas: [] });
    expect(nada.itens.every((b) => b.instrumentos.includes('violao') && b.compasso === '4/4')).toBe(true);
    expect((await ver('?instrumento=bateria&compasso=6/8')).itens.every((b) => b.golpes.every((g) => g.peca) && b.compasso === '6/8')).toBe(true);
    for (const q of ['?compasso=5/4', '?instrumento=voz']) expect((await pedir(ana, 'GET', `/batidas${q}`)).statusCode).toBe(400);

    const { id } = (await pedir(ana, 'POST', '/igrejas', { nome: 'Igreja da Batida' })).json();
    expect((await pedir(ana, 'PUT', `/igrejas/${id}/eu/instrumentos`, { instrumentos: ['voz', 'bateria'] })).statusCode).toBe(200);
    const nova = async (titulo: string, versao: object) => {
      const m = (await pedir(ana, 'POST', `/igrejas/${id}/musicas`, { titulo, origemDeclarada: 'Composição', versao: { nome: 'Nossa', ...versao } })).json();
      return { musicaId: m.id, versaoId: m.versoes[0].id };
    };
    const itens = [await nova('Sem andamento', {}), await nova('Canção lenta', { bpm: 52, compasso: '12/8' }), await nova('Torta', { bpm: 90, compasso: '5/4' })];
    const culto = (await pedir(ana, 'POST', `/igrejas/${id}/cultos`, { data: new Date(Date.now() + 86_400_000).toISOString() })).json();
    const rep = await pedir(ana, 'PUT', `/igrejas/${id}/cultos/${culto.id}/repertorio`, { itens });
    expect(rep.statusCode, rep.body).toBe(200);
    expect(await ver()).toMatchObject({ instrumento: 'bateria', compasso: '6/8', bpm: 52, musicas: [{ titulo: 'Canção lenta', compasso: '6/8', bpm: 52 }] });
    // Escolher outro compasso não leva o andamento da música junto.
    expect(await ver('?compasso=4/4')).toMatchObject({ compasso: '4/4', bpm: 72 });

    const r = await pedir(ana, 'POST', '/praticas-livres', { tipo: 'batidas', nota: 90 });
    expect([r.statusCode, r.json()]).toEqual([201, { nota: 90, minutos: 1 }]);
  });
});
