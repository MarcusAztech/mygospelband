import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('metas do ministério', () => {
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

  it('a liderança cria e avança; quem é do ministério acompanha; ao cumprir, o ministério é avisado', async () => {
    const conta = (n: string) => logar(app, enviador, `mt-${n}-${rodada}@exemplo.com`);
    const [lider, ana, caio] = [await conta('lider'), await conta('ana'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Metas ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id as string;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membros.find((m) => m.usuarioId === anaId)!.id, instrumentos: ['violao'] },
    ] });
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/mt-ana-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const url = `/igrejas/${igreja}/ministerios/${min}/metas`;

    // Ana é do ministério mas não lidera: não cria. Caio nem vê.
    expect((await pedir(ana, 'POST', url, { titulo: 'Aprender 4 músicas novas', total: 4 })).statusCode).toBe(403);
    expect((await pedir(caio, 'GET', url)).statusCode).toBe(404);

    const meta = await pedir(lider, 'POST', url, { titulo: '  Aprender 4 músicas novas ', total: 4, prazo: '2027-03-31' });
    expect(meta.statusCode).toBe(201);
    expect(meta.json()).toMatchObject({ titulo: 'Aprender 4 músicas novas', total: 4, feitos: 0, prazo: '2027-03-31', concluidaEm: null });
    const outra = (await pedir(lider, 'POST', url, { titulo: 'Ensaio geral uma vez por mês' })).json();
    expect(outra).toMatchObject({ total: 1, prazo: null });

    const daAna = (await pedir(ana, 'GET', url)).json();
    expect(daAna.lideranca).toBe(false);
    expect(daAna.itens.map((m: { titulo: string }) => m.titulo)).toEqual(['Aprender 4 músicas novas', 'Ensaio geral uma vez por mês']);
    // Nem pelo banco a Ana muda a meta.
    await comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) => tx.execute(sql`update ministerio_metas set feitos = 4 where id = ${meta.json().id}`));
    expect((await pedir(lider, 'GET', url)).json().itens[0].feitos).toBe(0);
    expect((await pedir(ana, 'PATCH', `${url}/${meta.json().id}`, { feitos: 1 })).statusCode).toBe(403);
    expect((await pedir(ana, 'DELETE', `${url}/${meta.json().id}`)).statusCode).toBe(404);

    // Avança; passar do total vira o total e cumpre, com aviso para a Ana (sem duplicar se marcar de novo).
    expect((await pedir(lider, 'PATCH', `${url}/${meta.json().id}`, { feitos: 3 })).json()).toMatchObject({ feitos: 3, concluidaEm: null });
    push.enviados.length = 0;
    const cumprida = (await pedir(lider, 'PATCH', `${url}/${meta.json().id}`, { feitos: 9 })).json();
    expect(cumprida.feitos).toBe(4);
    expect(cumprida.concluidaEm).not.toBeNull();
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.filter((e) => e.endpoint.includes(`mt-ana-${rodada}`))).toHaveLength(1);
    await pedir(lider, 'PATCH', `${url}/${meta.json().id}`, { titulo: 'Aprender 4 músicas novas no trimestre' });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.filter((e) => e.endpoint.includes(`mt-ana-${rodada}`))).toHaveLength(1);

    // Cumpridas vão para o fim; voltar um passo reabre.
    expect((await pedir(ana, 'GET', url)).json().itens.map((m: { id: string }) => m.id)).toEqual([outra.id, meta.json().id]);
    expect((await pedir(lider, 'PATCH', `${url}/${meta.json().id}`, { feitos: 3 })).json().concluidaEm).toBeNull();

    // Prazo some com null; apagar.
    expect((await pedir(lider, 'PATCH', `${url}/${meta.json().id}`, { prazo: null })).json().prazo).toBeNull();
    expect((await pedir(lider, 'DELETE', `${url}/${outra.id}`)).statusCode).toBe(204);
    expect((await pedir(ana, 'GET', url)).json().itens).toHaveLength(1);
  });
});
