import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('aviso a quem sai da escala', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const espera = () => new Promise((ok) => setTimeout(ok, 50));
  const dePara = () => push.enviados.filter((e) => e.endpoint.endsWith(`se-ana-${rodada}`) && e.carga.titulo === 'Você saiu da escala');
  let lider: string; let ana: string; let igreja: string; let membroAna: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `se-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `se-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Saída ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/se-ana-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    membroAna = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { usuarioId: string }) => m.usuarioId === anaId).id;
  });
  afterAll(async () => { await fechar?.(); });

  const culto = async () => (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString(), titulo: 'Santa ceia', tipo: 'evento' })).json().id as string;
  const escalar = async (c: string, funcao: string, rascunho = false) =>
    ((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/escala`, { membroId: membroAna, funcao, rascunho })).json().escala as { id: string; funcao: string }[]).find((e) => e.funcao === funcao)!.id;

  it('sai de vez: recebe aviso; ainda em outra função: não recebe', async () => {
    const c = await culto();
    const voz = await escalar(c, 'Voz');
    const violao = await escalar(c, 'Violão');
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/escalas/${voz}`)).statusCode).toBe(204);
    await espera();
    expect(dePara()).toHaveLength(0);
    await pedir(lider, 'DELETE', `/igrejas/${igreja}/escalas/${violao}`);
    await espera();
    expect(dePara()).toHaveLength(1);
    expect(dePara()[0]!.carga.corpo).toContain('Violão');
  });

  it('rascunho sai sem aviso', async () => {
    const c = await culto();
    const id = await escalar(c, 'Teclado', true);
    await pedir(lider, 'DELETE', `/igrejas/${igreja}/escalas/${id}`);
    await espera();
    expect(dePara()).toHaveLength(1);
  });
});
