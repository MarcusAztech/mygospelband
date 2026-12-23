import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { apagarOracoesAntigas } from '../src/servicos/oracao.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('pedidos de oração do ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: ReturnType<typeof criarBanco>['banco'];
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('quem é do ministério pede e ora; "só a liderança" fica com a liderança; quem pediu apaga', async () => {
    const conta = (n: string) => logar(app, enviador, `or-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia, caio] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Oração ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const id = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    const [anaId, biaId] = [await id(ana), await id(bia)];
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = (u: string) => membros.find((m) => m.usuarioId === u)!.id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Coral' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membro(anaId), instrumentos: ['voz'] }, { membroId: membro(biaId), instrumentos: ['voz'] },
    ] });
    const sub = (t: string, n: string) => pedir(t, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/or-${n}-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await sub(lider, 'lider'); await sub(bia, 'bia');
    const url = `/igrejas/${igreja}/ministerios/${min}/oracao`;

    // Caio é da igreja mas não do ministério: não vê nem pede.
    expect((await pedir(caio, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(caio, 'POST', url, { texto: 'Pela minha família' })).statusCode).toBe(404);

    push.enviados.length = 0;
    const aberto = await pedir(ana, 'POST', url, { texto: '  Pela viagem da família no fim de semana  ' });
    expect(aberto.statusCode).toBe(201);
    expect(aberto.json()).toMatchObject({ texto: 'Pela viagem da família no fim de semana', meu: true, soLideranca: false, oraram: 0, eu: false });
    const reservado = (await pedir(ana, 'POST', url, { texto: 'Assunto de saúde', soLideranca: true })).json();
    // O texto não sai em aviso do celular.
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.filter((e) => e.endpoint.includes(rodada))).toHaveLength(0);

    // Bia (do ministério) vê só o aberto; a liderança vê os dois.
    const daBia = (await pedir(bia, 'GET', url)).json();
    expect(daBia.lideranca).toBe(false);
    expect(daBia.itens.map((p: { texto: string }) => p.texto)).toEqual(['Pela viagem da família no fim de semana']);
    const doLider = (await pedir(lider, 'GET', url)).json();
    expect(doLider.lideranca).toBe(true);
    expect(doLider.itens).toHaveLength(2);
    // Nem pelo banco a Bia lê o "só a liderança".
    const pelaBia = await comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.execute(sql`select id from pedidos_oracao where id = ${reservado.id}`));
    expect(pelaBia.rows).toHaveLength(0);
    // E ninguém ora num pedido que não vê.
    expect((await pedir(bia, 'POST', `${url}/${reservado.id}/orei`)).statusCode).toBe(404);

    // No Hoje da Bia aparece o aberto (não o "só a liderança"); no da Ana, nada (são dela); no do Caio, nada (não é do ministério).
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/oracao`)).json().itens.map((p: { texto: string; ministerio: string }) => [p.texto, p.ministerio]))
      .toEqual([['Pela viagem da família no fim de semana', 'Coral']]);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/oracao`)).json().itens).toEqual([]);
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/eu/oracao`)).json().itens).toEqual([]);

    // Orei: alterna e conta.
    expect((await pedir(bia, 'POST', `${url}/${aberto.json().id}/orei`)).json()).toEqual({ eu: true, oraram: 1 });
    // Depois de orar, sai do Hoje dela.
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/oracao`)).json().itens).toEqual([]);
    expect((await pedir(lider, 'POST', `${url}/${aberto.json().id}/orei`)).json()).toEqual({ eu: true, oraram: 2 });
    expect((await pedir(bia, 'POST', `${url}/${aberto.json().id}/orei`)).json()).toEqual({ eu: false, oraram: 1 });

    // Só quem pediu marca como respondido; o respondido vai para o fim.
    expect((await pedir(bia, 'PATCH', `${url}/${aberto.json().id}`, { respondido: true })).statusCode).toBe(404);
    expect((await pedir(ana, 'PATCH', `${url}/${aberto.json().id}`, { respondido: true })).json().respondidoEm).not.toBeNull();
    expect((await pedir(lider, 'GET', url)).json().itens.map((p: { id: string }) => p.id)).toEqual([reservado.id, aberto.json().id]);

    // Bia não apaga o da Ana; a liderança apaga; a Ana apaga o dela de verdade (com os "orei").
    expect((await pedir(bia, 'DELETE', `${url}/${aberto.json().id}`)).statusCode).toBe(404);
    expect((await pedir(lider, 'DELETE', `${url}/${reservado.id}`)).statusCode).toBe(204);
    expect((await pedir(ana, 'DELETE', `${url}/${aberto.json().id}`)).statusCode).toBe(204);
    const sobrou = await comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) =>
      tx.execute(sql`select count(*)::int as n from oracoes_feitas where pedido_id = ${aberto.json().id}`));
    expect(sobrou.rows[0]).toEqual({ n: 0 });

    // Pelo banco, ninguém pede em nome de outra pessoa.
    await expect(comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.execute(sql`insert into pedidos_oracao (igreja_id, ministerio_id, autor_id, texto) values (${igreja}, ${min}, ${anaId}, 'falso')`))).rejects.toThrow();
  });

  it('passados 30 dias o pedido é apagado de verdade; os recentes ficam', async () => {
    const t = await logar(app, enviador, `or-prazo-${rodada}@exemplo.com`);
    const igreja = (await pedir(t, 'POST', '/igrejas', { nome: `Prazo ${rodada}` })).json().id;
    const min = (await pedir(t, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Coral' })).json().id;
    const url = `/igrejas/${igreja}/ministerios/${min}/oracao`;
    const [velho, novo] = [(await pedir(t, 'POST', url, { texto: 'Pedido velho' })).json().id, (await pedir(t, 'POST', url, { texto: 'Pedido novo' })).json().id];
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    try {
      await dono.query(`update pedidos_oracao set criado_em = now() - interval '31 days' where id = $1`, [velho]);
      await dono.query(`update pedidos_oracao set criado_em = now() - interval '29 days' where id = $1`, [novo]);
      expect(await apagarOracoesAntigas(banco)).toBeGreaterThanOrEqual(1);
      const { rows } = await dono.query('select id from pedidos_oracao where id = any($1)', [[velho, novo]]);
      expect(rows).toEqual([{ id: novo }]);
    } finally { await dono.end(); }
    // Ninguém encurta o prazo pela API.
    await expect(banco.execute(sql`select mgb_apagar_oracoes_antigas(1)`)).rejects.toThrow();
  });
});
