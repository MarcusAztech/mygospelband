import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { obrigadosDaSemana } from '../src/servicos/obrigados.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('obrigados no ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('quem é do ministério agradece outra pessoa dele; ela recebe aviso, vê no Hoje e marca como visto', async () => {
    const conta = (n: string) => logar(app, enviador, `ob-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia, caio] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Obrigados ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const id = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    const [anaId, biaId, caioId] = [await id(ana), await id(bia), await id(caio)];
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Som' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [anaId, biaId].map((u) => (
      { membroId: membros.find((m) => m.usuarioId === u)!.id, instrumentos: ['voz'] })) });
    await pedir(bia, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/ob-bia-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const url = `/igrejas/${igreja}/ministerios/${min}/obrigados`;

    const r = await pedir(ana, 'POST', url, { paraUsuarioId: biaId, texto: 'Valeu por segurar o som no domingo!' });
    expect(r.statusCode).toBe(201);
    const ob = r.json();
    expect(ob).toMatchObject({ paraId: biaId, meu: true, paraMim: false, encontro: null });
    await new Promise((ok) => setTimeout(ok, 80));
    const aviso = push.enviados.filter((x) => x.endpoint.includes(`ob-bia-${rodada}`));
    expect(aviso.map((x) => x.carga.etiqueta)).toEqual([`obrigado-${ob.id}`]);
    expect(aviso[0]!.carga.corpo).toBe('Valeu por segurar o som no domingo!');

    // Para si mesmo, para quem é de fora, ou vindo de quem é de fora: não.
    expect((await pedir(ana, 'POST', url, { paraUsuarioId: anaId, texto: 'Eu mesma' })).statusCode).toBe(422);
    expect((await pedir(ana, 'POST', url, { paraUsuarioId: caioId, texto: 'Valeu, Caio' })).statusCode).toBe(422);
    expect((await pedir(caio, 'POST', url, { paraUsuarioId: biaId, texto: 'Valeu, Bia' })).statusCode).toBe(404);
    expect((await pedir(caio, 'GET', url)).statusCode).toBe(404);

    // O ministério vê; a Bia vê no Hoje e marca como visto.
    const lista = (await pedir(bia, 'GET', url)).json();
    expect(lista.itens).toHaveLength(1);
    expect(lista.itens[0]).toMatchObject({ paraMim: true, meu: false });
    let meus = (await pedir(bia, 'GET', `/igrejas/${igreja}/eu/obrigados`)).json();
    expect(meus).toMatchObject({ naoVistos: 1, itens: [{ id: ob.id, ministerio: 'Som', visto: false }] });
    expect((await pedir(bia, 'PUT', `/igrejas/${igreja}/eu/obrigados/vistos`)).statusCode).toBe(204);
    meus = (await pedir(bia, 'GET', `/igrejas/${igreja}/eu/obrigados`)).json();
    expect(meus.naoVistos).toBe(0);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/obrigados`)).json().itens).toEqual([]);

    const fichaBia = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros/${membros.find((m) => m.usuarioId === biaId)!.id}/ficha`)).json();
    expect(fichaBia.obrigadosRecebidos).toBe(1);
    const dono = criarBanco(URL_APP!);
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id as string;
    expect(await comContexto(dono.banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => obrigadosDaSemana(tx))).toEqual(['Som: 1 obrigado para 1 pessoa 💛']);
    await dono.pool.end();

    // A Bia não apaga o que a Ana escreveu; a Ana e a liderança apagam.
    expect((await pedir(bia, 'DELETE', `${url}/${ob.id}`)).statusCode).toBe(404);
    expect((await pedir(ana, 'DELETE', `${url}/${ob.id}`)).statusCode).toBe(204);
    const outro = (await pedir(bia, 'POST', url, { paraUsuarioId: anaId, texto: 'Obrigada pela ajuda!' })).json();
    expect((await pedir(lider, 'DELETE', `${url}/${outro.id}`)).statusCode).toBe(204);
  });
});
