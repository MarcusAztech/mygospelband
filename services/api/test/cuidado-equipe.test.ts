import { cuidadoDaEquipe, type DadosPessoa } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const agora = new Date('2027-03-01T12:00:00Z');
const dias = (n: number) => new Date(agora.getTime() + n * 86_400_000);
const pessoa = (nome: string, escalas: DadosPessoa['escalas'], entrouEm = dias(-200)): DadosPessoa =>
  ({ membroId: randomUUID(), usuarioId: null, nome, avatar: null, entrouEm, escalas });

describe('regra do cuidado com a equipe', () => {
  it('parado, recusando e puxado; novato e quem tem escala marcada ficam de fora', () => {
    const r = cuidadoDaEquipe([
      pessoa('Ana Lima', [{ data: dias(-60), confirmacao: 'confirmado' }]),
      pessoa('Bia', [{ data: dias(-5), confirmacao: 'recusado' }, { data: dias(-12), confirmacao: 'recusado' }, { data: dias(-19), confirmacao: 'recusado' }]),
      pessoa('Caio', [-2, -6, -9, -13, -20].map((d) => ({ data: dias(d), confirmacao: 'confirmado' as const }))),
      pessoa('Duda', [], dias(-10)),
      pessoa('Edu', [{ data: dias(-70), confirmacao: 'confirmado' }, { data: dias(7), confirmacao: 'pendente' }]),
      pessoa('Fê', []),
      pessoa('Gil', [{ data: dias(-3), confirmacao: 'confirmado' }]),
    ], agora);
    expect(r.itens.map((i) => [i.nome, i.alerta])).toEqual([['Bia', 'recusando'], ['Caio', 'puxado'], ['Ana Lima', 'parado'], ['Fê', 'parado']]);
    expect(r.itens.find((i) => i.nome === 'Ana Lima')!.frase).toBe('Ana não toca há 60 dias e não tem nada marcado.');
    expect(r.itens.find((i) => i.nome === 'Fê')!.frase).toBe('Fê ainda não tocou nos últimos 90 dias. Que tal escalar como aprendiz junto com alguém?');
    expect(r.mediaVezes30).toBe(0.9);
  });

  it('quem pediu "pelo menos N vezes por mês" e está abaixo no mês aparece por último, como quer_mais', () => {
    const r = cuidadoDaEquipe([
      { ...pessoa('Hugo Reis', [{ data: dias(5), confirmacao: 'confirmado' }, { data: dias(-3), confirmacao: 'confirmado' }]), minPorMes: 2 },
      { ...pessoa('Iara', [{ data: dias(10), confirmacao: 'pendente' }]), minPorMes: 1 },
      { ...pessoa('Juca', [{ data: dias(8), confirmacao: 'recusado' }, { data: dias(-2), confirmacao: 'confirmado' }]), minPorMes: 1 },
    ], agora);
    expect(r.itens.map((i) => [i.nome, i.alerta])).toEqual([['Hugo Reis', 'quer_mais'], ['Juca', 'quer_mais']]);
    expect(r.itens[0]!.frase).toBe('Hugo pediu para tocar pelo menos 2 vezes por mês e tem 1 em março. Dá para pôr mais.');
    expect(r.itens[1]!.frase).toBe('Juca pediu para tocar pelo menos 1 vez por mês e ainda não tem nenhuma em março. Dá para pôr mais.');
  });

  it('quem está de pausa (férias) não aparece como parado nem recusando', () => {
    const r = cuidadoDaEquipe([
      { ...pessoa('Fê', []), pausaAte: dias(20) },
      { ...pessoa('Bia', [-5, -12, -19].map((d) => ({ data: dias(d), confirmacao: 'recusado' as const }))), pausaAte: dias(3) },
      { ...pessoa('Ana', []), pausaAte: dias(-1) },
    ], agora);
    expect(r.itens.map((i) => i.nome)).toEqual(['Ana']);
  });

  it('quem confirma e não vem (chamada marcou ausente em 2 dos últimos 3) aparece como faltando', () => {
    const conf = (d: number, presente: boolean | null) => ({ data: dias(d), confirmacao: 'confirmado' as const, presente });
    const r = cuidadoDaEquipe([
      pessoa('Hugo', [conf(-3, false), conf(-10, true), conf(-17, false), conf(-24, true)]),
      pessoa('Iara', [conf(-3, false), conf(-10, true), conf(-17, true), conf(-24, false)]),
      pessoa('Juca', [conf(-3, false), conf(-10, null), conf(-17, null)]),
    ], agora);
    expect(r.itens.map((i) => [i.nome, i.alerta])).toEqual([['Hugo', 'faltando']]);
    expect(r.itens[0]!.frase).toBe('Hugo confirmou e não veio em 2 dos últimos 3 encontros com chamada. Vale perguntar se está tudo bem.');
    // Ausente na chamada não conta como vez tocada.
    expect(r.itens[0]!.vezes30).toBe(2);
  });
});

describe.skipIf(!temBanco)('rota do cuidado com a equipe', () => {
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
    lider = await logar(app, enviador, `cu-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `cu-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Cuidado ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da manhã' })).json().id;
  });
  afterAll(async () => { await fechar?.(); });

  it('a chamada com ausência em 2 encontros acende "faltando"', async () => {
    const outro = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da tarde' })).json().id;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    const membroId = membros.find((m) => m.usuarioId === anaId)!.id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${outro}/membros`, { membros: [{ membroId, instrumentos: ['voz'] }] })).statusCode).toBe(200);
    for (const [d, presente] of [[2, false], [9, true], [16, false]] as const) {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() - d * 86_400_000).toISOString(), ministerioId: outro })).json().id;
      const e = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId, funcao: 'Voz' })).json().escala[0].id;
      await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${e}/confirmacao`, { confirmacao: 'confirmado' });
      expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/escalas/${e}/presenca`, { presente })).statusCode).toBe(200);
    }
    const r = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${outro}/cuidado`)).json();
    expect(r.itens.map((i: { alerta: string }) => i.alerta)).toEqual(['faltando']);
  });

  it('a liderança vê quem vem recusando; músico e ministério de outro lugar não', async () => {
    const pedido = (await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/pedidos`, { instrumentos: ['voz'] })).json();
    await pedir(lider, 'POST', `/igrejas/${igreja}/pedidos-ministerio/${pedido.id}/decidir`, { aceitar: true });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    const membroId = membros.find((m) => m.usuarioId === anaId)!.id;
    for (const d of [3, 10, 17]) {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + d * 86_400_000).toISOString(), ministerioId: min })).json().id;
      await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId, funcao: 'Voz' });
      const c = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId, funcao: 'Violão' })).json();
      const [voz, violao] = ['Voz', 'Violão'].map((f) => c.escala.find((x: { funcao: string }) => x.funcao === f).id);
      expect((await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${voz}/confirmacao`, { confirmacao: 'recusado' })).statusCode).toBe(200);
      // Duas funções no mesmo encontro contam uma vez; recusa só se recusou todas.
      if (d !== 3) await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${violao}/confirmacao`, { confirmacao: 'recusado' });
    }
    const antes = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/cuidado`)).json();
    expect(antes.itens).toEqual([]);
    const c3 = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos?ministerioId=${min}`)).json().itens[0];
    await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${c3.escala.find((x: { funcao: string }) => x.funcao === 'Violão').id}/confirmacao`, { confirmacao: 'recusado' });
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/cuidado`);
    expect(r.statusCode).toBe(200);
    expect(r.json().itens.map((i: { alerta: string }) => i.alerta)).toEqual(['recusando']);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/ministerios/${min}/cuidado`)).statusCode).toBe(403);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${randomUUID()}/cuidado`)).statusCode).toBe(404);
    // De férias (não pode por 7 dias ou mais, cobrindo hoje): sai da lista.
    const hoje = Date.now();
    await pedir(ana, 'POST', `/igrejas/${igreja}/indisponibilidades`, { inicio: new Date(hoje - 86_400_000).toISOString(), fim: new Date(hoje + 30 * 86_400_000).toISOString() });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/cuidado`)).json().itens).toEqual([]);
  });
});
