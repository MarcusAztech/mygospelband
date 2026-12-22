import { montarRetrospectiva, textoDaRetrospectiva } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const eu = randomUUID(); const ana = randomUUID();
const enc = (data: string, tipo: 'culto' | 'ensaio' | 'evento', escala: [string, string, 'confirmado' | 'recusado' | 'pendente', boolean | null?][], musicas: string[]) => ({
  id: randomUUID(), data, tipo, ministerioId: 'm1',
  escala: escala.map(([usuarioId, funcao, confirmacao, presente]) => ({ usuarioId, nome: usuarioId === eu ? 'Eu Mesmo' : 'Ana', funcao, confirmacao, presente: presente ?? null })),
  repertorio: musicas.map((titulo) => ({ musicaId: titulo, titulo })),
});

describe('regra da retrospectiva', () => {
  it('conta o que a pessoa serviu e os números da igreja', () => {
    const r = montarRetrospectiva(2026, [
      enc('2026-03-08T22:00:00Z', 'culto', [[eu, 'Violão', 'confirmado'], [eu, 'Voz', 'confirmado'], [ana, 'Teclado', 'confirmado']], ['Grande é o Senhor', 'Aleluia']),
      enc('2026-03-15T22:00:00Z', 'culto', [[eu, 'Violão', 'pendente'], [ana, 'Teclado', 'confirmado']], ['Grande é o Senhor']),
      enc('2026-03-14T22:00:00Z', 'ensaio', [[eu, 'Violão', 'confirmado']], ['Grande é o Senhor']),
      enc('2026-05-10T22:00:00Z', 'culto', [[eu, 'Violão', 'recusado'], [ana, 'Teclado', 'confirmado']], ['Santo']),
      enc('2026-06-10T22:00:00Z', 'evento', [[eu, 'Violão', 'confirmado', false], [ana, 'Voz', 'confirmado']], ['Santo']),
    ], eu, new Map([['m1', 'Louvor']]), true);
    expect(r.eu).toMatchObject({ encontros: 3, cultos: 2, ensaios: 1, eventos: 0, musicasDiferentes: 2, mesMaisAtivo: 'março', primeiroEncontro: '2026-03-08T22:00:00.000Z' });
    expect(r.eu.funcoes).toEqual([{ nome: 'Violão', vezes: 3 }, { nome: 'Voz', vezes: 1 }]);
    expect(r.eu.musicas[0]).toEqual({ nome: 'Grande é o Senhor', vezes: 3 });
    expect(r.eu.ministerios).toEqual([{ nome: 'Louvor', vezes: 3 }]);
    expect(r.igreja).toMatchObject({ encontros: 5, cultos: 3, ensaios: 1, eventos: 1, pessoas: 2, musicasDiferentes: 3 });
    expect(r.igreja.musicas[0]).toEqual({ nome: 'Grande é o Senhor', vezes: 2 });
    expect(r.igreja.quemMaisServiu).toEqual([{ nome: 'Ana', vezes: 4 }, { nome: 'Eu Mesmo', vezes: 3 }]);
    expect(textoDaRetrospectiva(r, 'Igreja Cen')).toContain('A que mais toquei: Grande é o Senhor (3x)');
    expect(montarRetrospectiva(2026, [], eu, new Map(), false).igreja.quemMaisServiu).toBeNull();
  });
});

describe.skipIf(!temBanco)('rota da retrospectiva', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let bia: string; let igreja: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `rt-lider-${rodada}@exemplo.com`);
    bia = await logar(app, enviador, `rt-bia-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Retro ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(bia, 'POST', '/convites/aceitar', { codigo });
    const biaId = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    const membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { usuarioId: string }) => m.usuarioId === biaId).id;
    const c = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() - 2 * 3600_000).toISOString() })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/escala`, { membroId: membro, funcao: 'Baixo' });
  });
  afterAll(async () => { await fechar?.(); });

  it('a pessoa vê os seus números; o ranking fica só com a liderança', async () => {
    const r = (await pedir(bia, 'GET', `/igrejas/${igreja}/retrospectiva`)).json();
    expect(r.eu).toMatchObject({ encontros: 1, funcoes: [{ nome: 'Baixo', vezes: 1 }] });
    expect(r.igreja).toMatchObject({ encontros: 1, pessoas: 1, quemMaisServiu: null });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/retrospectiva`)).json().igreja.quemMaisServiu).toHaveLength(1);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/retrospectiva?ano=2021`)).json().igreja.encontros).toBe(0);
  });
});
