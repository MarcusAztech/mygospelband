import { randomUUID } from 'node:crypto';
import { NOTAS_TOM, sugerirTom, TonsPorVoz } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

// Melodia em D, do Lá 57 ao Ré 74 (17 semitons).
const melodia = { grave: 57, aguda: 74, tom: 'D' };

describe('sugerirTom', () => {
  it('fica no tom de hoje quando cabe com folga', () => {
    expect(sugerirTom(melodia, { grave: 53, aguda: 79 })).toEqual({ tom: 'D', cabe: 'folgado' });
  });
  it('muda o mínimo para caber com folga', () => {
    // O teto confortável é 72: precisa descer 2.
    expect(sugerirTom(melodia, { grave: 50, aguda: 75 })).toEqual({ tom: 'C', cabe: 'folgado' });
    expect(sugerirTom(melodia, { grave: 57, aguda: 84 })).toEqual({ tom: 'E', cabe: 'folgado' });
  });
  it('homem e mulher cantam a mesma melodia em oitavas diferentes', () => {
    expect(sugerirTom(melodia, { grave: 41, aguda: 67 })).toEqual({ tom: 'D', cabe: 'folgado' });
  });
  it('sem folga, avisa que é justo; sem caber, diz que não cabe', () => {
    expect(sugerirTom(melodia, { grave: 57, aguda: 75 }).cabe).toBe('justo');
    expect(sugerirTom(melodia, { grave: 57, aguda: 70 }).cabe).toBe('nao_cabe');
  });
  it('tom menor continua menor e o nome é o que o app usa', () => {
    const r = sugerirTom({ grave: 57, aguda: 74, tom: 'Bbm' }, { grave: 50, aguda: 75 });
    expect(r.tom).toBe('Abm');
    expect(NOTAS_TOM).toContain('Ab');
  });
  it('a sugestão sempre cabe se algum tom couber', () => {
    for (let grave = 38; grave < 60; grave++) {
      for (let extensao = 22; extensao < 30; extensao++) expect(sugerirTom(melodia, { grave, aguda: grave + extensao }).cabe).toBe('folgado');
    }
  });
});

describe.skipIf(!temBanco)('voz pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('guarda, mostra só para a própria pessoa e apaga a extensão', async () => {
    const ana = await logar(app, enviador, `voz-ana-${rodada}@exemplo.com`);
    expect((await app.inject({ url: '/v1/eu/voz' })).statusCode).toBe(401);
    expect((await pedir(ana, 'GET', '/eu/voz')).json()).toEqual({ voz: null });
    const voz = { grave: 53, aguda: 74 };
    expect((await pedir(ana, 'PUT', '/eu/voz', { voz })).json()).toEqual({ voz });
    expect((await pedir(ana, 'GET', '/eu/voz')).json()).toEqual({ voz });
    // Menos de uma quinta ou de cabeça para baixo é erro de medida.
    expect((await pedir(ana, 'PUT', '/eu/voz', { voz: { grave: 60, aguda: 63 } })).statusCode).toBe(400);
    expect((await pedir(ana, 'PUT', '/eu/voz', { voz: { grave: 74, aguda: 53 } })).statusCode).toBe(400);
    expect((await pedir(ana, 'PUT', '/eu/voz', { voz: null })).json()).toEqual({ voz: null });
  });

  it('sugere o tom para quem mediu a voz, sem mostrar as notas dela', async () => {
    const lider = await logar(app, enviador, `voz-lider-${rodada}@exemplo.com`);
    const bia = await logar(app, enviador, `voz-bia-${rodada}@exemplo.com`);
    const fora = await logar(app, enviador, `voz-fora-${rodada}@exemplo.com`);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Voz ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(bia, 'POST', '/convites/aceitar', { codigo });
    const musica = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Da voz', origemDeclarada: 'teste' })).json().id;
    const criada = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${musica}/versoes`, { nome: 'Culto', tom: 'D' })).json();
    const url = `/igrejas/${igreja}/musicas/${musica}/versoes/${criada.versoes[0].id}`;
    await pedir(bia, 'PUT', '/eu/voz', { voz: { grave: 50, aguda: 75 } });
    await pedir(fora, 'PUT', '/eu/voz', { voz: { grave: 50, aguda: 75 } });

    expect((await pedir(lider, 'GET', `${url}/tons-por-voz`)).json()).toEqual({ melodia: null, itens: [] });
    expect((await pedir(bia, 'PUT', `${url}/melodia`, { melodia: { ...melodia, tom: 'X' } })).statusCode).toBe(400);
    expect((await pedir(bia, 'PUT', `${url}/melodia`, { melodia })).statusCode).toBe(200);
    const r = await pedir(lider, 'GET', `${url}/tons-por-voz`);
    const tons = TonsPorVoz.parse(r.json());
    expect(tons.melodia).toEqual(melodia);
    expect(tons.itens).toEqual([{ membroId: expect.any(String), nome: expect.any(String), tom: 'C', cabe: 'folgado' }]);
    expect(Object.keys(r.json().itens[0]).sort()).toEqual(['cabe', 'membroId', 'nome', 'tom']);

    // Editar a versão não apaga a melodia.
    await pedir(lider, 'PUT', url, { nome: 'Culto', tom: 'D', bpm: 90 });
    expect((await pedir(lider, 'GET', `${url}/tons-por-voz`)).json().melodia).toEqual(melodia);

    expect((await pedir(fora, 'GET', `${url}/tons-por-voz`)).statusCode).toBe(404);
    expect((await pedir(fora, 'PUT', `${url}/melodia`, { melodia: null })).statusCode).toBe(404);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${musica}/versoes/${randomUUID()}/melodia`, { melodia })).statusCode).toBe(404);
  });
});
