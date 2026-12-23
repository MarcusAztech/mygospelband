import { randomUUID } from 'node:crypto';
import type { TreinoDoDia } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { diaLocal } from '../src/conteudo/dia.js';
import { criarBanco, type Banco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { mensagemDoLembrete, rodarLembretesDePratica } from '../src/servicos/lembrete-pratica.js';
import { avisarPorPush, EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const dia = (mais: Partial<TreinoDoDia>): TreinoDoDia => ({
  dia: '2026-12-22', metaMinutos: 10, minutosFeitos: 0, sequencia: { atual: 0, melhor: 0 }, semana: [], precisaNivelar: false, lembreteHora: 19, passar: null, paradoHa: null, itens: [], ...mais });

describe('lembrete de treino (texto)', () => {
  it('diz quanto falta, o que vem e a sequência', () => {
    const item = { tipo: 'aula' as const, aulaId: 'violao-4-1', titulo: 'Pestana: F e Bm', instrumento: 'violao' as const, minutos: 10, motivo: '', nota: null };
    expect(mensagemDoLembrete(dia({ minutosFeitos: 4, sequencia: { atual: 3, melhor: 5 }, itens: [{ ...item, titulo: 'Outra', feito: true, nota: 90 }, { ...item, feito: false }] })))
      .toEqual({ titulo: 'Hora de treinar', corpo: 'Faltam 6 min para a sua meta. Próximo: Pestana: F e Bm. São 3 dias seguidos até aqui.', url: '/', etiqueta: 'lembrete-pratica' });
  });
  it('sem plano e sem sequência, fica só a meta', () => {
    expect(mensagemDoLembrete(dia({})).corpo).toBe('Faltam 10 min para a sua meta.');
  });
  it('na véspera, lembra de passar o repertório até a pessoa passar todas', () => {
    const passar = { igrejaId: 'i', cultoId: 'c', instrumento: 'baixo' as const, dias: 1, musicas: 3, passadasHoje: 1 };
    expect(mensagemDoLembrete(dia({ passar })).corpo).toBe('Você está na escala amanhã: passe o repertório inteiro. Faltam 10 min para a sua meta.');
    expect(mensagemDoLembrete(dia({ passar: { ...passar, dias: 0 } })).corpo).toMatch(/^Você está na escala hoje/);
    expect(mensagemDoLembrete(dia({ passar: { ...passar, passadasHoje: 3 } })).corpo).toBe('Faltam 10 min para a sua meta.');
  });
});

describe.skipIf(!temBanco)('lembrete de treino (envio)', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const aparelhos = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const endpoint = (n: string) => `https://updates.push.services.mozilla.com/wpush/v2/lembrete-${rodada}-${n}`;
  const pessoa = async (n: string, hora: number | null, aparelho = true) => {
    const token = await logar(app, enviador, `lembrete-${n}-${rodada}@exemplo.com`);
    if (aparelho) await pedir(token, 'POST', '/eu/push', { endpoint: endpoint(n), keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } });
    if (hora !== null) expect((await pedir(token, 'PUT', '/lembrete-pratica', { hora })).statusCode).toBe(200);
    return token;
  };
  // Hoje em São Paulo, na hora dada (UTC-3).
  const as = (hora: number, minuto = 0) => new Date(`${diaLocal(new Date())}T${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}:00-03:00`);
  const push = { chave: async () => 'x', avisar: (ids: string[], carga: Parameters<typeof avisarPorPush>[3]) => avisarPorPush(banco, aparelhos, ids, carga) };
  const rodar = async (quando: Date) => { aparelhos.enviados = []; await rodarLembretesDePratica(banco, { push, limite: 500 }, quando); return aparelhos.enviados.map((e) => e.endpoint).filter((e) => e.includes(rodada)); };

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: aparelhos } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('nasce desligado, guarda a hora sem mexer na meta e desliga', async () => {
    const ana = await pessoa('config', null, false);
    const ver = async () => (await pedir(ana, 'GET', '/treino-do-dia')).json();
    expect((await ver()).lembreteHora).toBeNull();
    await pedir(ana, 'PUT', '/meta-pratica', { minutos: 20 });
    expect((await pedir(ana, 'PUT', '/lembrete-pratica', { hora: 19 })).json()).toEqual({ hora: 19 });
    expect(await ver()).toMatchObject({ lembreteHora: 19, metaMinutos: 20 });
    await pedir(ana, 'PUT', '/meta-pratica', { minutos: 15 });
    expect(await ver()).toMatchObject({ lembreteHora: 19, metaMinutos: 15 });
    await pedir(ana, 'PUT', '/lembrete-pratica', { hora: null });
    expect((await ver()).lembreteHora).toBeNull();
    expect((await pedir(ana, 'PUT', '/lembrete-pratica', { hora: 3 })).statusCode).toBe(400);
  });

  it('chega uma vez por dia, na hora escolhida, e não atrasado de madrugada', async () => {
    await pessoa('dezenove', 19); await pessoa('sem-hora', null); await pessoa('manha', 7);
    expect(await rodar(as(18, 59))).toEqual([]);
    expect(await rodar(as(19))).toEqual([endpoint('dezenove')]);
    expect(await rodar(as(19, 1))).toEqual([]);
  });

  it('quem já bateu a meta ou não tem aparelho não recebe; quem fez só parte, sim', async () => {
    const pronta = await pessoa('pronta', 12); await pessoa('sem-aparelho', 12, false);
    await pedir(pronta, 'PUT', '/meta-pratica', { minutos: 10 });
    for (const aula of ['violao-1-1', 'violao-1-2', 'violao-1-3']) expect((await pedir(pronta, 'POST', `/aulas/${aula}/resultado`, { nota: 90 })).statusCode).toBeLessThan(300);
    const parcial = await pessoa('parcial', 12);
    await pedir(parcial, 'PUT', '/meta-pratica', { minutos: 30 });
    await pedir(parcial, 'POST', '/aulas/violao-1-1/resultado', { nota: 90 });
    expect(await rodar(as(12, 5))).toEqual([endpoint('parcial')]);
    expect(aparelhos.enviados.find((e) => e.endpoint === endpoint('parcial'))!.carga.corpo).toMatch(/^Faltam \d+ min/);
  });
});
