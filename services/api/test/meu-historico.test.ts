import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { mesesEntre, resumirMeuHistorico, type MinhaLinha } from '../src/servicos/meu-historico.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const dia = (m: number, d: number) => new Date(Date.UTC(2026, m - 1, d, 22));
const l = (cultoId: string, data: Date, funcao: string, confirmacao: MinhaLinha['confirmacao'], presente: boolean | null = null): MinhaLinha =>
  ({ cultoId, data, tipo: 'culto', titulo: null, local: 'Templo', funcao, confirmacao, presente });

describe('meu histórico de escalas', () => {
  it('lista os meses do período, virando o ano', () => {
    expect(mesesEntre(new Date('2026-11-15T12:00:00Z'), new Date('2027-02-01T12:00:00Z'))).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
  });

  it('junta funções do mesmo encontro, separa recusa, conta músicas e meses', () => {
    const linhas = [
      l('c1', dia(10, 4), 'Voz', 'confirmado', true), l('c1', dia(10, 4), 'Violão', 'confirmado', true),
      l('c2', dia(11, 8), 'Voz', 'pendente', false),
      l('c3', dia(11, 22), 'Teclado', 'recusado'),
      l('c4', dia(12, 6), 'Voz', 'confirmado'),
    ];
    const musicas = new Map([
      ['c1', [{ musicaId: 'm1', titulo: 'Grande é o Senhor' }, { musicaId: 'm2', titulo: 'Aclame' }]],
      ['c2', [{ musicaId: 'm1', titulo: 'Grande é o Senhor' }]],
      ['c3', [{ musicaId: 'm3', titulo: 'Não toquei' }]],
      ['c4', [{ musicaId: 'm1', titulo: 'Grande é o Senhor' }, { musicaId: 'm1', titulo: 'Grande é o Senhor' }]],
    ]);
    const r = resumirMeuHistorico(linhas, musicas, dia(10, 1), dia(12, 20));
    expect(r).toMatchObject({ vezes: 3, recusou: 1, veio: 1, faltou: 1 });
    expect(r.funcoes).toEqual([{ funcao: 'Voz', vezes: 3 }, { funcao: 'Violão', vezes: 1 }]);
    expect(r.porMes).toEqual([{ mes: '2026-10', vezes: 1 }, { mes: '2026-11', vezes: 1 }, { mes: '2026-12', vezes: 1 }]);
    expect(r.musicas).toEqual([{ musicaId: 'm1', titulo: 'Grande é o Senhor', vezes: 3 }, { musicaId: 'm2', titulo: 'Aclame', vezes: 1 }]);
    expect(r.encontros.map((e) => [e.cultoId, e.confirmacao, e.funcoes])).toEqual([
      ['c4', 'confirmado', ['Voz']], ['c3', 'recusado', ['Teclado']], ['c2', 'pendente', ['Voz']], ['c1', 'confirmado', ['Voz', 'Violão']],
    ]);
  });
});

describe.skipIf(!temBanco)('rota do meu histórico', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let estranho: string; let igreja: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `hist-lider-${rodada}@exemplo.com`);
    estranho = await logar(app, enviador, `hist-fora-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Histórico ${rodada}` })).json().id;
  });
  afterAll(async () => { await fechar?.(); });

  it('quem ainda não tocou vê zero e os meses do período; quem não é da igreja não vê', async () => {
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/eu/historico-escala?dias=90`);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ vezes: 0, recusou: 0, encontros: [], musicas: [] });
    expect(r.json().porMes.length).toBeGreaterThanOrEqual(3);
    expect((await pedir(estranho, 'GET', `/igrejas/${igreja}/eu/historico-escala`)).statusCode).toBe(404);
  });
});
