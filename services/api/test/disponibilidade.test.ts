import { randomUUID } from 'node:crypto';
import { mesDe } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { mensagensDePedidoDisponibilidade } from '../src/servicos/disponibilidade.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('e-mail do pedido de disponibilidade', () => {
  it('diz o mês, o prazo e o link da tela', () => {
    const [m] = mensagensDePedidoDisponibilidade({
      igreja: 'Igreja Cen', igrejaId: 'i1', quemPede: 'Marcos', mes: '2027-01', prazo: new Date('2026-12-28T23:00:00Z'),
      pessoas: [{ usuario_id: '01a29aaf-544b-7744-9c42-90ec6fa8b7e1', email: 'bia@exemplo.com', nome: 'Bia Lima' }],
      urlPublica: 'https://app.exemplo.com', segredo: 'x',
    });
    expect(m!.assunto).toBe('Até seg., 28/12: marque os dias em que você não pode em janeiro');
    expect(m!.texto).toContain('Marcos vai montar a escala de janeiro de 2027 da Igreja Cen');
    expect(m!.texto).toContain('https://app.exemplo.com/indisponibilidade?mes=2027-01&igrejaId=i1');
  });
});

describe.skipIf(!temBanco)('disponibilidade do mês', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let igreja: string; let pedido: string;
  const agora = new Date();
  const mes = mesDe(new Date(agora.getFullYear(), agora.getMonth() + 1, 15));

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `dp-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `dp-ana-${rodada}@exemplo.com`);
    bia = await logar(app, enviador, `dp-bia-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Disp ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    for (const [t, n] of [[ana, 'ana'], [bia, 'bia']] as const) {
      await pedir(t, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/dp-${n}-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    }
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança pede; um por mês; e-mail para os outros', async () => {
    const corpo = { mes, prazo: new Date(Date.now() + 5 * 86_400_000).toISOString() };
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos`, corpo)).statusCode).toBe(403);
    enviador.mensagens = [];
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos`, corpo);
    expect(r.statusCode).toBe(201);
    pedido = r.json().id;
    expect(r.json().acompanhamento.faltam).toHaveLength(3);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(enviador.mensagens.map((m) => m.para).sort()).toEqual([`dp-ana-${rodada}@exemplo.com`, `dp-bia-${rodada}@exemplo.com`]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos`, corpo)).statusCode).toBe(409);
  });

  it('cada um responde por si; a liderança vê quem falta; o membro não vê a lista', async () => {
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos/${pedido}/resposta`)).statusCode).toBe(204);
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos/${pedido}/resposta`)).statusCode).toBe(204);
    const daAna = (await pedir(ana, 'GET', `/igrejas/${igreja}/disponibilidade/pedidos`)).json().itens[0];
    expect(daAna).toMatchObject({ mes, respondi: true, acompanhamento: null });
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/disponibilidade/pedidos`)).json().itens[0].respondi).toBe(false);
    const doLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/disponibilidade/pedidos`)).json().itens[0];
    expect(doLider.acompanhamento.responderam).toHaveLength(1);
    expect(doLider.acompanhamento.faltam).toHaveLength(2);
  });

  it('avisa todos no celular ao pedir; o lembrete vai só para quem falta, uma vez a cada 12h', async () => {
    expect(push.enviados.filter((e) => e.carga.titulo.startsWith('Quais dias você não pode')).length).toBe(2);
    push.enviados.length = 0;
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos/${pedido}/cobrar`)).statusCode).toBe(403);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos/${pedido}/cobrar`);
    expect(r.json()).toEqual({ lembrados: 1 });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.map((e) => e.endpoint.split('/').pop())).toEqual([`dp-bia-${rodada}`]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/disponibilidade/pedidos/${pedido}/cobrar`)).statusCode).toBe(429);
  });

  it('a liderança apaga o pedido', async () => {
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/disponibilidade/pedidos/${pedido}`)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/disponibilidade/pedidos/${pedido}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/disponibilidade/pedidos`)).json().itens).toEqual([]);
  });
});
