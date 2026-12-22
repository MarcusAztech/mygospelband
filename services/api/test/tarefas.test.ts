import { randomUUID } from 'node:crypto';
import { fraseDasTarefas, podeMarcarTarefa } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('regras das tarefas', () => {
  it('diz quem pode marcar', () => {
    const eu = { usuarioId: 'u', lideranca: false, naEscala: true };
    expect(podeMarcarTarefa({ responsavelId: 'u' }, eu)).toBe(true);
    expect(podeMarcarTarefa({ responsavelId: 'x' }, eu)).toBe(false);
    expect(podeMarcarTarefa({ responsavelId: null }, eu)).toBe(true);
    expect(podeMarcarTarefa({ responsavelId: null }, { ...eu, naEscala: false })).toBe(false);
    expect(podeMarcarTarefa({ responsavelId: 'x' }, { ...eu, lideranca: true, naEscala: false })).toBe(true);
  });

  it('resume em frase', () => {
    expect(fraseDasTarefas([])).toBe('Nenhuma tarefa');
    expect(fraseDasTarefas([{ feita: true }, { feita: false }, { feita: false }])).toBe('1 de 3 feitas');
    expect(fraseDasTarefas([{ feita: true }, { feita: true }])).toBe('Tudo feito');
    expect(fraseDasTarefas([{ feita: true }])).toBe('Tarefa feita');
  });
});

describe.skipIf(!temBanco)('tarefas do encontro', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let caio: string; let fora: string;
  let igreja: string; let culto: string; let proximo: string; let anaId: string; let foraId: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `ta-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, caio, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Tarefas ${rodada}` })).json().id;
    await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` });
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idDe = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    anaId = await idDe(ana); foraId = await idDe(fora);
    const membro = async (t: string) => { const id = await idDe(t); return membros.find((m) => m.usuarioId === id)!.id; };
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString() })).json().id;
    proximo = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 10 * 86_400_000).toISOString() })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: await membro(ana), funcao: 'Violão' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: await membro(bia), funcao: 'Voz' });
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/ta-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança cria, e o responsável precisa ser da igreja', async () => {
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/tarefas`, { texto: 'Levar cabos' })).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/tarefas`, { texto: 'Levar cabos', responsavelId: foraId })).statusCode).toBe(422);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/tarefas`, { texto: 'Levar cabos', responsavelId: anaId });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ texto: 'Levar cabos', ordem: 0, feita: false, responsavel: { id: anaId } });
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/tarefas`, { texto: 'Ligar o som' })).json().ordem).toBe(1);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.some((e) => e.endpoint.endsWith(`ta-${rodada}`) && e.carga.titulo === 'Tarefa para você' && e.carga.corpo.startsWith('Levar cabos'))).toBe(true);
  });

  it('cada um marca o que pode', async () => {
    const lista = (await pedir(bia, 'GET', `/igrejas/${igreja}/cultos/${culto}/tarefas`)).json().itens as { id: string; texto: string; possoMarcar: boolean }[];
    const cabos = lista.find((t) => t.texto === 'Levar cabos')!; const som = lista.find((t) => t.texto === 'Ligar o som')!;
    expect([cabos.possoMarcar, som.possoMarcar]).toEqual([false, true]);
    expect((await pedir(bia, 'PUT', `/igrejas/${igreja}/tarefas/${cabos.id}/feita`, { feita: true })).statusCode).toBe(403);
    expect((await pedir(caio, 'PUT', `/igrejas/${igreja}/tarefas/${som.id}/feita`, { feita: true })).statusCode).toBe(403);
    expect((await pedir(fora, 'PUT', `/igrejas/${igreja}/tarefas/${som.id}/feita`, { feita: true })).statusCode).toBe(404);
    expect((await pedir(bia, 'PUT', `/igrejas/${igreja}/tarefas/${som.id}/feita`, { feita: true })).statusCode).toBe(200);
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/tarefas/${cabos.id}/feita`, { feita: true })).statusCode).toBe(200);
    const depois = (await pedir(caio, 'GET', `/igrejas/${igreja}/cultos/${culto}/tarefas`)).json().itens as { feita: boolean; feitaPor: string | null; possoMarcar: boolean }[];
    expect(depois.every((t) => t.feita && t.feitaPor && !t.possoMarcar)).toBe(true);
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/tarefas/${cabos.id}/feita`, { feita: false })).json()).toEqual({ feita: false });
  });

  it('mostra as minhas tarefas dos próximos encontros', async () => {
    const minhas = (await pedir(ana, 'GET', `/igrejas/${igreja}/eu/tarefas`)).json().itens as { texto: string; culto: { id: string } }[];
    expect(minhas.map((t) => t.texto).sort()).toEqual(['Levar cabos', 'Ligar o som']);
    expect(minhas[0]!.culto.id).toBe(culto);
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/eu/tarefas`)).json().itens).toEqual([]);
  });

  it('muda, copia para outro encontro e apaga', async () => {
    const [cabos] = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/tarefas`)).json().itens as { id: string }[];
    expect((await pedir(ana, 'PATCH', `/igrejas/${igreja}/tarefas/${cabos!.id}`, { texto: 'x y' })).statusCode).toBe(403);
    const mudada = await pedir(lider, 'PATCH', `/igrejas/${igreja}/tarefas/${cabos!.id}`, { texto: 'Levar cabos e pedais', responsavelId: null });
    expect(mudada.json()).toMatchObject({ texto: 'Levar cabos e pedais', responsavel: null });
    const copia = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${proximo}/tarefas/copiar/${culto}`);
    expect(copia.statusCode).toBe(200);
    expect((copia.json().itens as { texto: string; feita: boolean }[]).map((t) => [t.texto, t.feita])).toEqual([['Levar cabos e pedais', false], ['Ligar o som', false]]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${proximo}/tarefas/copiar/${culto}`)).json().itens).toHaveLength(2);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/tarefas/${cabos!.id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/tarefas/${cabos!.id}`)).statusCode).toBe(404);
    expect((await pedir(fora, 'GET', `/igrejas/${igreja}/cultos/${culto}/tarefas`)).statusCode).toBe(404);
  });
  it('encontro novo do ministério já vem com as tarefas padrão', async () => {
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'X', tarefas: Array.from({ length: 16 }, (_, i) => `Tarefa ${i}`) })).statusCode).toBe(400);
    const min = await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor', tarefas: ['Levar os cabos', 'Ligar o som'] });
    expect(min.json().tarefas).toEqual(['Levar os cabos', 'Ligar o som']);
    const c = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 5 * 86_400_000).toISOString(), ministerioId: min.json().id })).json().id;
    const itens = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${c}/tarefas`)).json().itens as { texto: string; ordem: number; responsavel: unknown }[];
    expect(itens.map((t) => [t.texto, t.ordem, t.responsavel])).toEqual([['Levar os cabos', 0, null], ['Ligar o som', 1, null]]);
    const semMin = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 6 * 86_400_000).toISOString() })).json().id;
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${semMin}/tarefas`)).json().itens).toEqual([]);
  });
});
