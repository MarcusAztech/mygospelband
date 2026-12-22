import { planoDeEnsaio } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const agora = new Date('2027-03-01T12:00:00Z');
const antes = (d: number) => new Date(agora.getTime() - d * 86_400_000);
const musica = (titulo: string, vezes: number, ultima: number | null) => ({ musicaId: randomUUID(), titulo, tom: 'G', vezes, ultimaVez: ultima === null ? null : antes(ultima) });

describe('regra do plano de ensaio', () => {
  it('aquece com a conhecida, dá mais tempo à nova e guarda a passagem final', () => {
    const r = planoDeEnsaio([musica('Conhecida', 8, 10), musica('Nova', 0, null), musica('Antiga', 5, 200), musica('Pouca', 1, 30)], 90, agora);
    expect(r.itens.map((i) => [i.titulo, i.motivo])).toEqual([
      ['Conhecida', 'conhecida'], ['Nova', 'nova'], ['Antiga', 'faz_tempo'], ['Pouca', 'pouco_tocada'],
    ]);
    expect(r.passagemFinalMin).toBe(10);
    expect(r.itens.reduce((s, i) => s + i.minutos, 0) + r.passagemFinalMin).toBe(90);
    const min = Object.fromEntries(r.itens.map((i) => [i.titulo, i.minutos]));
    expect(min.Nova).toBeGreaterThan(min.Antiga!);
    expect(min.Antiga).toBeGreaterThan(min.Conhecida!);
    expect(r.itens.every((i) => i.minutos % 5 === 0 && i.minutos >= 5)).toBe(true);
  });

  it('ensaio curto não tem passagem final; tudo novo começa pela primeira', () => {
    const r = planoDeEnsaio([musica('A', 0, null), musica('B', 0, null), musica('C', 0, null), musica('D', 0, null)], 30, agora);
    expect(r.passagemFinalMin).toBe(0);
    expect(r.itens.map((i) => i.titulo)).toEqual(['A', 'B', 'C', 'D']);
    expect(planoDeEnsaio([], 90, agora)).toEqual({ itens: [], passagemFinalMin: 0 });
  });
});

describe.skipIf(!temBanco)('rota do plano de ensaio', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  let lider: string; let fora: string; let igreja: string; let ensaio: string; let domingo: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `pe-lider-${rodada}@exemplo.com`);
    fora = await logar(app, enviador, `pe-fora-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Ensaio ${rodada}` })).json().id;
    await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` });
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da tarde' })).json().id;
    const nova = async (titulo: string) => (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'Composição', versao: { nome: 'Ao vivo', tom: 'D' } })).json();
    const [velha, inedita] = [await nova('Velha conhecida'), await nova('Inédita')];
    const repertorio = (culto: string, ms: { id: string; versoes: { id: string }[] }[]) =>
      pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: ms.map((m) => ({ musicaId: m.id, versaoId: m.versoes[0]!.id })) });
    const passado = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(-20), ministerioId: min })).json().id;
    await repertorio(passado, [velha]);
    domingo = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(5), ministerioId: min })).json().id;
    await repertorio(domingo, [velha, inedita]);
    ensaio = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(3), ministerioId: min, tipo: 'ensaio' })).json().id;
  });
  afterAll(async () => { await fechar?.(); });

  it('ensaio sem repertório ensaia o do próximo culto, contando o histórico do ministério', async () => {
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${ensaio}/plano-ensaio?minutos=60`);
    expect(r.statusCode).toBe(200);
    const p = r.json();
    expect(p.alvo.cultoId).toBe(domingo);
    expect(p.itens.map((i: { titulo: string; motivo: string; vezes: number }) => [i.titulo, i.motivo, i.vezes]))
      .toEqual([['Inédita', 'nova', 0], ['Velha conhecida', 'pouco_tocada', 1]]);
    expect(p.minutos).toBe(60);
  });

  it('de fora não vê; encontro que não existe dá 404', async () => {
    expect((await pedir(fora, 'GET', `/igrejas/${igreja}/cultos/${ensaio}/plano-ensaio`)).statusCode).toBe(404);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${randomUUID()}/plano-ensaio`)).statusCode).toBe(404);
  });
});
