import { randomUUID } from 'node:crypto';
import { encontroQueChoca, fraseDaChegada, fraseDoChoque, horaDeBrasilia, nomeDoEncontro } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('regra do choque de horário', () => {
  const base = '2026-12-27T22:00:00Z';
  it('acha o encontro mais próximo a menos de 3 horas, ignorando o próprio', () => {
    const lista = [
      { cultoId: 'a', data: base, rotulo: 'Culto' },
      { cultoId: 'b', data: '2026-12-27T20:00:00Z', rotulo: 'Ensaio · Jovens' },
      { cultoId: 'c', data: '2026-12-27T23:30:00Z', rotulo: 'Evento' },
      { cultoId: 'd', data: '2026-12-28T01:00:00Z', rotulo: 'Longe' },
    ];
    expect(encontroQueChoca(lista, 'a', base)?.cultoId).toBe('c');
    expect(encontroQueChoca(lista.filter((e) => e.cultoId !== 'c'), 'a', base)?.cultoId).toBe('b');
    expect(encontroQueChoca([lista[0]!, lista[3]!], 'a', base)).toBeNull();
  });
  it('nome e hora em Brasília', () => {
    expect(nomeDoEncontro({ tipo: 'ensaio', titulo: null, ministerio: 'Jovens' })).toBe('Ensaio · Jovens');
    expect(nomeDoEncontro({ tipo: 'culto', titulo: 'Santa Ceia', ministerio: null })).toBe('Santa Ceia');
    expect(horaDeBrasilia('2026-12-27T22:30:00Z')).toBe('19:30');
    expect(fraseDaChegada('2026-12-27T22:00:00Z', 60)).toBe('Chegar às 18:00 (1h antes)');
    expect(fraseDaChegada('2026-12-27T22:00:00Z', 90)).toBe('Chegar às 17:30 (1h30 antes)');
    expect(fraseDaChegada('2026-12-27T22:00:00Z', 30)).toBe('Chegar às 18:30 (30 min antes)');
    expect(fraseDaChegada('2026-12-27T22:00:00Z', null)).toBeNull();
    expect(fraseDoChoque({ cultoId: 'b', data: '2026-12-27T20:00:00Z', rotulo: 'Ensaio · Jovens' })).toBe('Também está em Ensaio · Jovens às 17:00');
  });
});

describe.skipIf(!temBanco)('choques de horário na escala', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let igreja: string; let membroAna: string;
  let cultoA: string; let cultoB: string; let cultoLonge: string;
  const inicio = new Date(Date.now() + 5 * 86_400_000);

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `ch-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `ch-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Choques ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    membroAna = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    const criar = async (ms: number, extra: object = {}) =>
      (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(inicio.getTime() + ms).toISOString(), ...extra })).json().id as string;
    cultoA = await criar(0);
    cultoB = await criar(90 * 60_000, { tipo: 'ensaio' });
    cultoLonge = await criar(6 * 3_600_000);
  });
  afterAll(async () => { await fechar?.(); });

  it('a escala avisa quando a pessoa está em outro encontro perto', async () => {
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${cultoA}/escala`, { membroId: membroAna, funcao: 'Voz' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${cultoB}/escala`, { membroId: membroAna, funcao: 'Violão' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${cultoLonge}/escala`, { membroId: membroAna, funcao: 'Voz' });
    const de = new Date(inicio.getTime() - 3_600_000).toISOString();
    const ate = new Date(inicio.getTime() + 86_400_000).toISOString();
    const cultos = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`)).json().itens as
      { id: string; escala: { choque?: string | null }[] }[];
    const de1 = (id: string) => cultos.find((c) => c.id === id)!.escala[0]!.choque;
    expect(de1(cultoA)).toMatch(/^Também está em Ensaio às \d\d:\d\d$/);
    expect(de1(cultoB)).toMatch(/^Também está em Culto às/);
    expect(de1(cultoLonge)).toBeNull();
  });

  it('a liderança vê a lista de choques; músico não', async () => {
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/choques`)).statusCode).toBe(403);
    const r = (await pedir(lider, 'GET', `/igrejas/${igreja}/choques?dias=30`)).json();
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0].encontros.map((e: { cultoId: string; funcao: string }) => `${e.cultoId}:${e.funcao}`))
      .toEqual([`${cultoA}:Voz`, `${cultoB}:Violão`]);
  });

  it('copiar escala pula quem está em outro encontro perto; recusa não conta', async () => {
    const cultoC = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(inicio.getTime() + 60 * 60_000).toISOString() })).json().id;
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${cultoC}/copiar-escala/${cultoLonge}`);
    expect(r.json().pulados).toEqual([expect.objectContaining({ motivo: 'em_outro_encontro' })]);
    // Ana recusa os dois encontros perto: some o choque.
    const minhas = async (id: string) => (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos?de=${encodeURIComponent(new Date(inicio.getTime() - 3_600_000).toISOString())}&ate=${encodeURIComponent(new Date(inicio.getTime() + 86_400_000).toISOString())}`))
      .json().itens.find((c: { id: string }) => c.id === id).escala[0].id as string;
    for (const c of [cultoA, cultoB]) await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${await minhas(c)}/confirmacao`, { confirmacao: 'recusado' });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/choques?dias=30`)).json().itens).toEqual([]);
  });
});
