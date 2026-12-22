import { indicadoresDoMinisterio, type EncontroParaIndicador } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const e = (membroId: string | null, funcao: string, confirmacao: 'pendente' | 'confirmado' | 'recusado', presente: boolean | null = null, aprendiz = false) =>
  ({ membroId, funcao, confirmacao, presente, aprendiz });

describe('indicadores do ministério (regra)', () => {
  it('mês a mês, com os meses vazios, e o que mudou', () => {
    const agora = new Date('2027-03-20T12:00:00Z');
    const encontros: EncontroParaIndicador[] = [
      { data: new Date('2027-02-07T22:00:00Z'), notas: [3, 3], escala: [e('a', 'Baixo', 'confirmado', true), e('b', 'Voz', 'confirmado', true)] },
      { data: new Date('2027-02-14T22:00:00Z'), notas: [], escala: [e('a', 'Baixo', 'confirmado', true), e('c', 'Voz', 'confirmado', false), e('x', 'Baixo', 'pendente', null, true)] },
      { data: new Date('2027-03-07T22:00:00Z'), notas: [2], escala: [e('a', 'Baixo', 'recusado'), e('b', 'Voz', 'confirmado', true), e(null, 'Bateria', 'pendente')] },
      { data: new Date('2027-03-27T22:00:00Z'), notas: [], escala: [e('a', 'Baixo', 'pendente')] }, // ainda não aconteceu
    ];
    const r = indicadoresDoMinisterio(encontros, [{ instrumento: 'baixo', quantidade: 1 }, { instrumento: 'voz', quantidade: 1 }], 3, agora);
    expect(r.meses.map((m) => m.mes)).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(r.meses[0]).toMatchObject({ encontros: 0, confirmadas: null, nota: null });
    expect(r.meses[1]).toEqual({ mes: '2027-02', encontros: 2, pessoas: 4, confirmadas: 100, recusas: 0, presenca: 75, vagasCompletas: 100, nota: 3 });
    expect(r.meses[2]).toEqual({ mes: '2027-03', encontros: 1, pessoas: 1, confirmadas: 50, recusas: 1, presenca: 100, vagasCompletas: 0, nota: 2 });
    expect(r.destaques).toEqual([
      'A confirmação caiu de 100% para 50% em março.',
      'A presença subiu de 75% para 100% em março.',
      'A cobertura das vagas caiu de 100% para 0% em março.',
      'A nota do "como foi" caiu de 3 para 2.',
    ]);
  });
});

describe.skipIf(!temBanco)('rota dos indicadores do ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let igreja: string; let min: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `in-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `in-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Indicadores ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite' })).json().id;
  });
  afterAll(async () => { await fechar?.(); });

  it('a liderança vê os meses; músico não; ministério de fora dá 404', async () => {
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/indicadores?meses=4`);
    expect(r.statusCode).toBe(200);
    expect(r.json().meses).toHaveLength(4);
    expect(r.json().meses.every((m: { encontros: number }) => m.encontros === 0)).toBe(true);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/ministerios/${min}/indicadores`)).statusCode).toBe(403);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${randomUUID()}/indicadores`)).statusCode).toBe(404);
  });
});
