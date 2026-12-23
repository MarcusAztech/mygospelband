import { randomUUID } from 'node:crypto';
import { centavosDoTexto } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { diaLocal } from '../src/conteudo/dia.js';
import { comprasEsperando } from '../src/servicos/compras-ministerio.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('valor digitado', () => {
  it('lê reais com vírgula ou ponto e recusa o que não é número', () => {
    expect(centavosDoTexto('12,50')).toBe(1250);
    expect(centavosDoTexto('R$ 1.200,00')).toBe(120000);
    expect(centavosDoTexto('7.5')).toBe(750);
    expect(centavosDoTexto('')).toBeNull();
    expect(centavosDoTexto('doze')).toBeNull();
  });
});

describe.skipIf(!temBanco)('lista de compras do ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: ReturnType<typeof criarBanco>['banco'];
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('quem é do ministério pede, a liderança decide e quem pediu fica sabendo; de fora não vê', async () => {
    const conta = (n: string) => logar(app, enviador, `cp-${n}-${rodada}@exemplo.com`);
    const [lider, ana, caio] = [await conta('lider'), await conta('ana'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Compras ${rodada}` })).json().id;
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id as string;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id as string;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membros.find((m) => m.usuarioId === anaId)!.id, instrumentos: ['violao'] },
    ] });
    for (const [t, n] of [[lider, 'lider'], [ana, 'ana']] as const) {
      await pedir(t, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/cp-${n}-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    }
    const url = `/igrejas/${igreja}/ministerios/${min}/compras`;
    const novos = async () => { await new Promise((ok) => setTimeout(ok, 80)); return push.enviados.filter((x) => x.endpoint.includes(rodada)); };

    // A Ana pede; a liderança recebe aviso.
    const r = await pedir(ana, 'POST', url, { item: 'Encordoamento 010', quantidade: 2, valorCentavos: 9000, motivo: 'Violão do culto' });
    expect(r.statusCode).toBe(201);
    const cordas = r.json();
    expect(cordas).toMatchObject({ estado: 'pedido', meu: true, quantidade: 2 });
    expect(cordas.pedidoPor).toBeTruthy();
    let enviados = await novos();
    expect(enviados.map((x) => [x.endpoint.includes('cp-lider'), x.carga.etiqueta])).toEqual([[true, `compra-${cordas.id}`]]);
    expect(enviados[0]!.carga.corpo).toContain('R$ 90');

    // Quem não é do ministério não vê nem pede; a Ana não decide.
    expect((await pedir(caio, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(caio, 'POST', url, { item: 'Pilhas' })).statusCode).toBe(404);
    expect((await pedir(ana, 'PATCH', `${url}/${cordas.id}`, { estado: 'aprovado' })).statusCode).toBe(403);

    // Pedido da liderança já entra aprovado e não avisa ninguém.
    const antes = push.enviados.length;
    const pilhas = (await pedir(lider, 'POST', url, { item: 'Pilhas AA', quantidade: 8, valorCentavos: 4000 })).json();
    expect(pilhas).toMatchObject({ estado: 'aprovado', meu: true });
    expect(push.enviados.length).toBe(antes);

    let lista = (await pedir(ana, 'GET', url)).json();
    expect(lista).toMatchObject({ lideranca: false, esperando: 1, aprovadoCentavos: 4000, compradoNoMesCentavos: 0 });
    expect(lista.itens.map((c: { id: string }) => c.id)).toEqual([cordas.id, pilhas.id]);
    expect(lista.itens[1].meu).toBe(false);
    const resumo = await comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => comprasEsperando(tx));
    expect(resumo).toEqual(['Banda: 1 pedido de compra esperando (Encordoamento 010).']);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/compras-esperando`)).json())
      .toEqual({ itens: [{ ministerioId: min, ministerio: 'Banda', esperando: 1, primeiros: ['Encordoamento 010'] }] });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/compras-esperando`)).json()).toEqual({ itens: [] });
    const csv = await pedir(ana, 'GET', `${url}/planilha`);
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-disposition']).toContain('compras-banda.csv');
    expect(csv.body).toContain('Item;Quantidade;Valor estimado;Estado;Para quê;Pedido por;Decidido por;Comprado em;Pedido em');
    expect(csv.body).toContain('Encordoamento 010;2;R$ 90;Esperando;Violão do culto;');
    expect((await pedir(caio, 'GET', `${url}/planilha`)).statusCode).toBe(404);

    // A liderança aprova e compra; a Ana fica sabendo.
    expect((await pedir(lider, 'PATCH', `${url}/${cordas.id}`, { estado: 'comprado', valorCentavos: 8500 })).json())
      .toMatchObject({ estado: 'comprado', compradoEm: diaLocal(new Date()), valorCentavos: 8500 });
    enviados = (await novos()).filter((x) => x.endpoint.includes('cp-ana'));
    expect(enviados.at(-1)!.carga.titulo).toBe('🛒 Encordoamento 010 foi comprado');
    lista = (await pedir(lider, 'GET', url)).json();
    expect(lista).toMatchObject({ lideranca: true, esperando: 0, aprovadoCentavos: 4000, compradoNoMesCentavos: 8500 });

    // A Ana apaga o próprio só enquanto ninguém decidiu.
    const outro = (await pedir(ana, 'POST', url, { item: 'Cabo P10' })).json();
    expect((await pedir(ana, 'DELETE', `${url}/${cordas.id}`)).statusCode).toBe(404);
    expect((await pedir(ana, 'DELETE', `${url}/${pilhas.id}`)).statusCode).toBe(404);
    expect((await pedir(ana, 'DELETE', `${url}/${outro.id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'DELETE', `${url}/${pilhas.id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'POST', url, { item: 'X' })).statusCode).toBe(400);
  });
});
