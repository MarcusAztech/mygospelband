import { randomUUID } from 'node:crypto';
import { ListaParesDeAcordes } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { paresDeAcordes } from '../src/conteudo/trocas-acordes.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const nomes = (pares: ReturnType<typeof paresDeAcordes>) => pares.map((p) => [p.de.nome, p.para.nome, p.musica]);

describe('pares de acordes', () => {
  it('as trocas mais repetidas da música vêm primeiro, em qualquer sentido e na forma simples', () => {
    const pares = paresDeAcordes([{ titulo: 'Aurora', acordes: ['G', 'D/F#', 'Em7', 'C', 'G', 'D', 'G', 'C'] }]);
    // G e D trocam três vezes, G e C duas.
    expect(nomes(pares).slice(0, 2)).toEqual([['G', 'D', 'Aurora'], ['C', 'G', 'Aurora']]);
    expect(pares).toHaveLength(6);
  });
  it('acorde repetido não é troca, e o que não tem forma simples quebra a sequência', () => {
    expect(nomes(paresDeAcordes([{ titulo: 'X', acordes: ['A', 'A7', 'Bº', 'E'] }])).filter((p) => p[2])).toEqual([]);
  });
  it('divide as vagas entre as músicas e não repete par', () => {
    const longa = { titulo: 'Longa', acordes: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Cm', 'Dm'] };
    const pares = nomes(paresDeAcordes([longa, { titulo: 'Curta', acordes: ['Bb', 'Eb'] }]));
    expect(pares.some((p) => p[2] === 'Curta')).toBe(true);
    expect(new Set(pares.map(([a, b]) => [a, b].sort().join())).size).toBe(pares.length);
  });
  it('sem música, os pares comuns, com a posição da mão', () => {
    const pares = paresDeAcordes([]);
    expect(pares.every((p) => p.musica === null)).toBe(true);
    expect(pares[0]).toMatchObject({ de: { nome: 'Em', casas: [0, 2, 2, 0, 0, 0] }, para: { nome: 'Am', casas: [null, 0, 2, 2, 1, 0] } });
  });
});

describe.skipIf(!temBanco)('trocas pela API', () => {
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

  it('guarda o recorde de cada par, nos dois sentidos, só para a própria pessoa', async () => {
    expect((await app.inject({ url: '/v1/trocas-de-acordes' })).statusCode).toBe(401);
    const [ana, bia] = await Promise.all(['a', 'b'].map((x) => logar(app, enviador, `trocas-${x}-${randomUUID().slice(0, 8)}@exemplo.com`)));
    const fazer = async (de: string, para: string, trocas: number) => pedir(ana!, 'POST', '/trocas-de-acordes', { de, para, trocas });
    const par = async (token: string) => ListaParesDeAcordes.parse((await pedir(token, 'GET', '/trocas-de-acordes')).json()).itens.find((p) => p.de.nome === 'Em' && p.para.nome === 'Am')!;
    expect(await par(ana!)).toMatchObject({ recorde: null, ultima: null, vezes: 0 });

    const um = await fazer('Em', 'Am', 15);
    expect([um.statusCode, um.json()]).toEqual([201, { nota: 50, minutos: 1, recorde: 15, bateuRecorde: false }]);
    expect((await fazer('Am', 'Em', 36)).json()).toEqual({ nota: 100, minutos: 1, recorde: 36, bateuRecorde: true });
    expect((await fazer('Em', 'Am', 20)).json()).toMatchObject({ nota: 67, recorde: 36, bateuRecorde: false });
    expect(await par(ana!)).toMatchObject({ recorde: 36, ultima: 20, vezes: 3 });
    expect(await par(bia!)).toMatchObject({ recorde: null, vezes: 0 });

    for (const corpo of [{ de: 'Em', para: 'Em', trocas: 5 }, { de: 'H', para: 'Em', trocas: 5 }, { de: 'C', para: 'Em', trocas: -1 }]) {
      expect((await pedir(ana!, 'POST', '/trocas-de-acordes', corpo)).statusCode).toBe(400);
    }
    // Conta no dia e na lista dos treinos rápidos.
    const rapidos = (await pedir(ana!, 'GET', '/praticas-livres')).json().itens;
    expect(rapidos.find((i: { tipo: string }) => i.tipo === 'trocas')).toMatchObject({ minutos: 1, nivel: null, vezes: 3, ultima: { nota: 67 } });
  });
});
