import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('caixinha de sugestões do ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: ReturnType<typeof criarBanco>['banco'];
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const espera = () => new Promise((ok) => setTimeout(ok, 50));

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('quem é do ministério manda; a liderança e quem lidera leem; anônima não guarda o nome', async () => {
    const conta = (n: string) => logar(app, enviador, `sg-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia, caio] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Sugestões ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const id = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    const [anaId, biaId, caioId] = [await id(ana), await id(bia), await id(caio)];
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = (u: string) => membros.find((m) => m.usuarioId === u)!.id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da tarde', liderId: caioId })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membro(anaId), instrumentos: ['violao'] }, { membroId: membro(caioId), instrumentos: ['baixo'] },
    ] });
    const sub = (t: string, n: string) => pedir(t, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/sg-${n}-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await sub(lider, 'lider'); await sub(caio, 'caio');
    const url = `/igrejas/${igreja}/ministerios/${min}/sugestoes`;

    // Bia não é do ministério.
    expect((await pedir(bia, 'POST', url, { texto: 'Mais ensaios' })).statusCode).toBe(404);

    push.enviados.length = 0;
    const comNome = await pedir(ana, 'POST', url, { texto: '  Que tal ensaiar no sábado de manhã?  ' });
    expect(comNome.statusCode).toBe(201);
    expect(comNome.json().anonima).toBe(false);
    await espera();
    const cargas = push.enviados.filter((e) => e.endpoint.includes(rodada)).map((e) => e.carga as { titulo: string; corpo: string });
    expect(cargas).toHaveLength(2);
    expect(cargas[0]).toMatchObject({ titulo: '💡 Sugestão no Banda da tarde', corpo: expect.stringMatching(/ mandou uma sugestão\. Toque para ler\.$/) });

    push.enviados.length = 0;
    expect((await pedir(ana, 'POST', url, { texto: 'O som do retorno está alto demais', anonima: true })).statusCode).toBe(201);
    await espera();
    expect(push.enviados.find((e) => e.endpoint.endsWith(`sg-lider-${rodada}`))?.carga).toMatchObject({ corpo: 'Chegou uma sugestão anônima. Toque para ler.' });

    // Ana vê só a que mandou com nome.
    const daAna = (await pedir(ana, 'GET', url)).json();
    expect(daAna.todas).toBe(false);
    expect(daAna.itens.map((s: { texto: string; minha: boolean }) => [s.texto, s.minha])).toEqual([['Que tal ensaiar no sábado de manhã?', true]]);

    // A liderança da igreja e quem lidera o ministério veem as duas; a anônima vem sem nome.
    for (const t of [lider, caio]) {
      const l = (await pedir(t, 'GET', url)).json();
      expect(l.todas).toBe(true);
      expect(l.naoLidas).toBe(2);
      const anonima = l.itens.find((s: { texto: string }) => s.texto.startsWith('O som'));
      expect(anonima.autor).toBeNull();
      expect(l.itens.find((s: { texto: string }) => s.texto.startsWith('Que tal')).autor.id).toBe(anaId);
      expect((await pedir(t, 'GET', `/igrejas/${igreja}/sugestoes-novas`)).json().itens).toEqual([{ ministerioId: min, ministerio: 'Banda da tarde', naoLidas: 2 }]);
    }
    // Quem não lidera não vê contagem (nem das próprias).
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/sugestoes-novas`)).json().itens).toEqual([]);
    // Nem pelo banco a anônima aponta para alguém.
    const noBanco = await comContexto(banco, { usuarioId: caioId, igrejaId: igreja }, (tx) =>
      tx.execute<{ autor_id: string | null }>(sql`select autor_id from ministerio_sugestoes where ministerio_id = ${min} and texto like 'O som%'`));
    expect(noBanco.rows).toEqual([{ autor_id: null }]);

    // Marcar como lida: só a liderança.
    const primeira = (await pedir(lider, 'GET', url)).json().itens[0].id;
    expect((await pedir(ana, 'PATCH', `${url}/${primeira}`, { lida: true })).statusCode).toBe(403);
    expect((await pedir(caio, 'PATCH', `${url}/${primeira}`, { lida: true })).statusCode).toBe(204);
    const depois = (await pedir(lider, 'GET', url)).json();
    expect(depois.naoLidas).toBe(1);
    expect(depois.itens.at(-1).id).toBe(primeira);

    // Pelo banco, ninguém manda em nome de outra pessoa, nem quem é de fora do ministério.
    await expect(comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) =>
      tx.execute(sql`insert into ministerio_sugestoes (igreja_id, ministerio_id, autor_id, texto) values (${igreja}, ${min}, ${biaId}, 'falsa')`))).rejects.toThrow();
    await expect(comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.execute(sql`insert into ministerio_sugestoes (igreja_id, ministerio_id, texto) values (${igreja}, ${min}, 'de fora')`))).rejects.toThrow();

    // Apagar: só a liderança.
    expect((await pedir(ana, 'DELETE', `${url}/${primeira}`)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', `${url}/${primeira}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', url)).json().itens).toHaveLength(1);
  });
});
