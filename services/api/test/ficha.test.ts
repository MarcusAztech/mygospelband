import { randomUUID } from 'node:crypto';
import { descreverIndisponibilidade, novoDiaFixo, taxaDePresenca } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('frases da ficha', () => {
  it('descreve período e dia fixo; calcula a presença', () => {
    expect(descreverIndisponibilidade({ inicio: '2026-12-24T03:00:00Z', fim: '2027-01-03T02:59:00Z', recorrencia: null })).toBe('24/12 a 02/01');
    expect(descreverIndisponibilidade({ inicio: '2026-12-24T03:00:00Z', fim: '2026-12-25T02:59:00Z', recorrencia: null })).toBe('24/12');
    expect(descreverIndisponibilidade(novoDiaFixo({ semana: 0, ordem: 1 }, 'dia'))).toBe('Todo 1º domingo do mês');
    expect(taxaDePresenca({ veio: 3, faltou: 1 })).toBe(75);
    expect(taxaDePresenca({ veio: 0, faltou: 0 })).toBeNull();
  });
});

describe.skipIf(!temBanco)('ficha da pessoa', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let igreja: string; let membroAna: string; let culto: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `ficha-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `ficha-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Ficha ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    membroAna = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString(), tipo: 'ensaio' })).json().id;
    for (const funcao of ['Voz', 'Violão']) await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroAna, funcao });
    await pedir(ana, 'POST', `/igrejas/${igreja}/indisponibilidades`, novoDiaFixo({ semana: 0, ordem: -1 }, 'dia'));
  });
  afterAll(async () => { await fechar?.(); });

  it('a liderança vê as próximas escalas (funções juntas) e os dias em que não pode', async () => {
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/membros/${membroAna}/ficha`);
    expect(r.statusCode).toBe(200);
    const f = r.json();
    expect(f.membro.id).toBe(membroAna);
    expect(f.proximas).toEqual([expect.objectContaining({ cultoId: culto, tipo: 'ensaio', funcoes: ['Voz', 'Violão'], confirmacao: 'pendente' })]);
    expect(f.naoPode).toEqual(['Último domingo do mês']);
    expect(f.historico.vezes).toBe(0);
  });

  it('músico não vê a ficha; outra igreja dá 404', async () => {
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/membros/${membroAna}/ficha`)).statusCode).toBe(403);
    const outra = (await pedir(ana, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    const daAna = (await pedir(ana, 'GET', `/igrejas/${outra}/membros`)).json().itens[0].id;
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/membros/${daAna}/ficha`)).statusCode).toBe(404);
  });

  it('a liderança marca e apaga dias em que a pessoa não pode; músico não marca por outro', async () => {
    const periodo = { inicio: new Date(Date.now() + 10 * 86_400_000).toISOString(), fim: new Date(Date.now() + 12 * 86_400_000).toISOString() };
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/fi-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const membroLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'lider').id;
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/indisponibilidades`, { ...periodo, membroId: membroLider })).statusCode).toBe(403);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/indisponibilidades?membroId=${membroLider}`)).statusCode).toBe(403);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/indisponibilidades`, { ...periodo, membroId: membroAna });
    expect(r.statusCode).toBe(201);
    // A Ana fica sabendo no celular.
    await new Promise((ok) => setTimeout(ok, 50));
    const carga = push.enviados.find((e) => e.endpoint.endsWith(`fi-${rodada}`))?.carga;
    expect(carga?.titulo).toBe('A liderança marcou que você não pode');
    expect(carga?.url).toBe(`/indisponibilidade?igrejaId=${igreja}`);
    // Vale para a Ana (ela vê nos dias dela), não para quem marcou.
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/indisponibilidades`)).json().itens.map((i: { id: string }) => i.id)).toContain(r.json().id);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/indisponibilidades`)).json().itens).toEqual([]);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/indisponibilidades?membroId=${membroAna}`)).json().itens).toHaveLength(2);
    const h = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((x: { frase: string }) => x.frase);
    expect(h.some((t: string) => /marcou dias em que .+ não pode tocar/.test(t))).toBe(true);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/indisponibilidades`, { ...periodo, membroId: randomUUID() })).statusCode).toBe(404);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/indisponibilidades/${r.json().id}`)).statusCode).toBe(204);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/indisponibilidades`)).json().itens).toHaveLength(1);
  });
});
