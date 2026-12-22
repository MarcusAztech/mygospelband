import { randomUUID } from 'node:crypto';
import { Aquecimento, EXTENSAO_MINIMA } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { aquecimento } from '../src/conteudo/aquecimento.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const alturas = (p: Aquecimento['passos'][number]) => p.bases.flatMap((b) => p.desenho.map((d) => b + d));

describe('aquecimento da voz', () => {
  it('nenhuma nota sai da extensão da pessoa, da voz mais curta à mais larga', () => {
    for (let grave = 33; grave <= 70; grave++) for (let tamanho = EXTENSAO_MINIMA; grave + tamanho <= 88; tamanho++) {
      const a = Aquecimento.parse(aquecimento({ grave, aguda: grave + tamanho }, true));
      expect(a.passos.length, `${grave}+${tamanho}`).toBeGreaterThanOrEqual(3);
      for (const n of a.passos.flatMap(alturas)) expect(n >= grave && n <= grave + tamanho, `${grave}+${tamanho}: ${n}`).toBe(true);
    }
  });
  it('com voz de sobra, deixa folga nas pontas, que é onde força', () => {
    const notas = aquecimento({ grave: 45, aguda: 69 }, true).passos.flatMap(alturas);
    expect(Math.min(...notas)).toBeGreaterThanOrEqual(47);
    expect(Math.max(...notas)).toBeLessThanOrEqual(66);
  });
  it('começa no meio, sobe aos poucos, volta para onde começou, e o último exercício é o mais agudo', () => {
    const { passos } = aquecimento({ grave: 45, aguda: 69 }, true);
    for (const { id, bases } of passos) {
      const subida = bases.slice(0, -1);
      expect(subida, id).toEqual([...new Set(subida)].sort((a, b) => a - b));
      expect(bases.at(-1), id).toBe(bases[0]);
      for (let i = 1; i < subida.length; i++) expect(subida[i]! - subida[i - 1]!, id).toBeLessThanOrEqual(2);
    }
    const picos = passos.map((p) => Math.max(...alturas(p)));
    expect(picos.at(-1)).toBe(Math.max(...picos));
    expect(picos[0]).toBeLessThan(picos.at(-1)!);
  });
  it('uma sílaba para cada nota', () => {
    for (const p of aquecimento({ grave: 45, aguda: 69 }, true).passos) expect(p.silabas.length, p.id).toBe(p.desenho.length);
  });
});

describe.skipIf(!temBanco)('aquecimento pela API', () => {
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

  it('usa a extensão medida; sem ela, a voz grave ou aguda pedida; e conta no dia', async () => {
    expect((await app.inject({ url: '/v1/aquecimento' })).statusCode).toBe(401);
    const ana = await logar(app, enviador, `aquecer-${randomUUID().slice(0, 8)}@exemplo.com`);
    const ver = async (q = '') => Aquecimento.parse((await pedir(ana, 'GET', `/aquecimento${q}`)).json());
    const [grave, aguda] = [await ver('?voz=grave'), await ver('?voz=aguda')];
    expect([grave.medida, aguda.medida]).toEqual([false, false]);
    expect(aguda.faixa.grave).toBeGreaterThan(grave.faixa.grave);
    expect(await ver()).toEqual(grave);
    expect((await pedir(ana, 'GET', '/aquecimento?voz=media')).statusCode).toBe(400);

    expect((await pedir(ana, 'PUT', '/eu/voz', { voz: { grave: 53, aguda: 74 } })).statusCode).toBe(200);
    // A medida vale mais do que o pedido.
    expect(await ver('?voz=grave')).toMatchObject({ medida: true, faixa: { grave: 53, aguda: 74 } });

    const r = await pedir(ana, 'POST', '/praticas-livres', { tipo: 'aquecer', nota: 88 });
    expect([r.statusCode, r.json()]).toEqual([201, { nota: 88, minutos: 2 }]);
    const rapidos = (await pedir(ana, 'GET', '/praticas-livres')).json().itens;
    expect(rapidos.find((i: { tipo: string }) => i.tipo === 'aquecer')).toMatchObject({ nivel: null, vezes: 1, ultima: { nota: 88 } });
  });
});
