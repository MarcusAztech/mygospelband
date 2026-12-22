import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { noLimite, passouDoLimite } from '../src/servicos/limite.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('contas do limite por mês', () => {
  const d = (dia: number) => new Date(Date.UTC(2027, 1, dia, 22));
  const horarios = [d(3), d(10), d(17)].map((x) => x.getTime());
  it('os primeiros N do mês valem; dali em diante passa', () => {
    expect([d(3), d(10), d(17)].map((x) => passouDoLimite(2, horarios, x))).toEqual([false, false, true]);
    expect(passouDoLimite(undefined, horarios, d(17))).toBe(false);
  });
  it('no limite: já tem N encontros sem contar este', () => {
    expect(noLimite(3, horarios, d(24))).toBe(true);
    expect(noLimite(3, horarios, d(17))).toBe(false);
    expect(noLimite(undefined, horarios, d(24))).toBe(false);
  });
});

describe.skipIf(!temBanco)('limite de escalas por mês', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let igreja: string; let membroAna: string;
  let culto1: string; let culto2: string; let culto3: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `lim-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `lim-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Limite ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: ['voz'] });
    const idAna = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    membroAna = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { usuarioId: string }) => m.usuarioId === idAna).id;
    // Três encontros no mesmo mês, daqui a dois meses (dia 5, 12 e 19, 19h em Brasília).
    const agora = new Date();
    const dia = (n: number) => new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 2, n, 22)).toISOString();
    culto1 = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(5) })).json().id;
    culto2 = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(12) })).json().id;
    culto3 = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(19) })).json().id;
  });
  afterAll(async () => { await fechar?.(); });

  it('cada um marca o seu limite; fora da faixa é recusado; liderança vê', async () => {
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/limite`, { maxPorMes: 0 })).statusCode).toBe(400);
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/limite`, { maxPorMes: 1 })).json()).toEqual({ maxPorMes: 1 });
    expect((await pedir(ana, 'GET', '/eu')).json().igrejas[0].maxPorMes).toBe(1);
    const m = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((x: { id: string }) => x.id === membroAna);
    expect(m.maxPorMes).toBe(1);
  });

  it('o rodízio e os substitutos deixam de fora quem chegou no limite', async () => {
    const antes = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto2}/sugestao`)).json();
    expect(antes.sugestoes.some((s: { membroId: string }) => s.membroId === membroAna)).toBe(true);
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto1}/escala`, { membroId: membroAna, funcao: 'Voz' });
    const depois = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto2}/sugestao`)).json();
    expect(depois.sugestoes.some((s: { membroId: string }) => s.membroId === membroAna)).toBe(false);
    const subs = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto2}/substitutos?funcao=Voz`)).json();
    expect(subs.itens ?? subs).not.toContainEqual(expect.objectContaining({ membroId: membroAna }));
  });

  it('a escala avisa quando passa; recusa não conta', async () => {
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto2}/escala`, { membroId: membroAna, funcao: 'Voz' });
    const lista = async () => (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos?de=${new Date().toISOString()}&ate=${new Date(Date.now() + 120 * 86_400_000).toISOString()}`)).json().itens as
      { id: string; escala: { id: string; passouDoLimite: boolean }[] }[];
    let cultos = await lista();
    expect(cultos.find((c) => c.id === culto1)!.escala[0]!.passouDoLimite).toBe(false);
    expect(cultos.find((c) => c.id === culto2)!.escala[0]!.passouDoLimite).toBe(true);
    // Ana recusa o primeiro: o segundo passa a caber no limite.
    const e1 = cultos.find((c) => c.id === culto1)!.escala[0]!.id;
    await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${e1}/confirmacao`, { confirmacao: 'recusado' });
    cultos = await lista();
    expect(cultos.find((c) => c.id === culto2)!.escala[0]!.passouDoLimite).toBe(false);
  });

  it('"quero tocar mais": o mínimo não passa do limite e põe a pessoa na frente do rodízio', async () => {
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/minimo`, { minPorMes: 3 })).statusCode).toBe(422);
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/limite`, { maxPorMes: null });
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/minimo`, { minPorMes: 3 })).json()).toEqual({ minPorMes: 3 });
    expect((await pedir(ana, 'GET', '/eu')).json().igrejas[0].minPorMes).toBe(3);
    const m = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((x: { id: string }) => x.id === membroAna);
    expect(m.minPorMes).toBe(3);
    // Ana já está no encontro 2 (o 1 ela recusou): no 3, ela tem 1 de 3 e vem na frente com o motivo.
    const s = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto3}/sugestao`)).json();
    const daAna = s.sugestoes.find((x: { membroId: string }) => x.membroId === membroAna);
    expect(daAna.motivo).toBe('quer tocar pelo menos 3 vezes por mês e tem 1 neste mês');
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/minimo`, { minPorMes: null });
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/limite`, { maxPorMes: 1 });
  });

  it('a equipe pula quem chegou no limite', async () => {
    const equipe = (await pedir(lider, 'POST', `/igrejas/${igreja}/equipes`, { nome: 'Time', itens: [{ membroId: membroAna, funcao: 'Voz' }] })).json().id;
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto3}/equipe/${equipe}`)).json();
    expect(r.escalados).toBe(0);
    expect(r.pulados[0].motivo).toBe('no_limite');
  });

  it('"Montar o mês" conta quem pediu para tocar mais e ficou abaixo do mínimo', async () => {
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/limite`, { maxPorMes: null });
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/minimo`, { minPorMes: 5 });
    const mes = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 2, 12, 22)).toISOString().slice(0, 7);
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/escala-do-mes/preencher`, { mes })).json();
    const daAna = r.abaixoDoMinimo.find((p: { membroId: string }) => p.membroId === membroAna);
    expect(daAna).toMatchObject({ min: 5 });
    expect(daAna.tem).toBeLessThan(5);
    // A Ana vê o próprio mês: sem recusa e sem rascunho.
    const meu = (await pedir(ana, 'GET', `/igrejas/${igreja}/eu/mes?mes=${mes}`)).json();
    expect(meu).toMatchObject({ mes, maxPorMes: null, minPorMes: 5 });
    expect(meu.encontros).toBeGreaterThanOrEqual(1);
    expect(meu.encontros).toBeLessThanOrEqual(daAna.tem);
  });
});
