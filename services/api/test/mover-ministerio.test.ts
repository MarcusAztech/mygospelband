import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('passar alguém para outro ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('leva os instrumentos, avisa a pessoa e diz quantas escalas ficaram no antigo', async () => {
    const conta = (n: string) => logar(app, enviador, `mv-${n}-${rodada}@exemplo.com`);
    const [lider, ana] = [await conta('lider'), await conta('ana')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Mover ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    const anaUsuario = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    const mAna = ((await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[]).find((m) => m.usuarioId === anaUsuario)!.id;
    const de = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Manhã' })).json().id;
    const para = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Noite' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${de}/membros`, { membros: [{ membroId: mAna, instrumentos: ['violao', 'voz'] }] });
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${para}/membros`, { membros: [{ membroId: mAna, instrumentos: ['voz', 'baixo'] }] });
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 5 * 86_400_000).toISOString(), ministerioId: de })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: mAna, funcao: 'Violão' });
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/mv-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });

    const url = `/igrejas/${igreja}/ministerios/${de}/membros/${mAna}/mover`;
    expect((await pedir(ana, 'POST', url, { para })).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', url, { para: de })).statusCode).toBe(422);
    const r = await pedir(lider, 'POST', url, { para });
    expect(r.statusCode).toBe(200);
    expect(r.json().escalasNaOrigem).toBe(1);
    const naNoite = r.json().ministerio.membros.find((p: { membroId: string }) => p.membroId === mAna);
    expect([...naNoite.instrumentos].sort()).toEqual(['baixo', 'violao', 'voz']);
    const lista = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens as { id: string; membros: { membroId: string }[] }[];
    expect(lista.find((m) => m.id === de)!.membros.map((p) => p.membroId)).not.toContain(mAna);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.some((e) => e.endpoint.endsWith(`mv-${rodada}`) && e.carga.titulo === 'Você agora faz parte do Noite')).toBe(true);
    expect(JSON.stringify((await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json())).toMatch(/do Manhã para o Noite/);
    // O histórico também sai em planilha.
    const csv = await pedir(lider, 'GET', `/igrejas/${igreja}/historico/planilha?dias=1`);
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.body.startsWith('\uFEFFQuando;Quem;O que fez;Por onde')).toBe(true);
    expect(csv.body).toMatch(/passou .* do Manhã para o Noite;app/);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/historico/planilha`)).statusCode).toBe(403);
    // Já não está no antigo.
    expect((await pedir(lider, 'POST', url, { para })).statusCode).toBe(404);
  });
});
