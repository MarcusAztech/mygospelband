import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { equipamentosComProblema } from '../src/servicos/equipamentos.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('equipamentos do ministério', () => {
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

  it('a liderança cadastra; quem é do ministério vê e avisa defeito; a liderança é avisada e conserta', async () => {
    const conta = (n: string) => logar(app, enviador, `eq-${n}-${rodada}@exemplo.com`);
    const [lider, ana, caio] = [await conta('lider'), await conta('ana'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Equip ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id as string;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membros.find((m) => m.usuarioId === anaId)!.id, instrumentos: ['voz'] },
    ] });
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/eq-lider-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const url = `/igrejas/${igreja}/ministerios/${min}/equipamentos`;

    expect((await pedir(ana, 'POST', url, { nome: 'Microfone sem fio' })).statusCode).toBe(403);
    expect((await pedir(caio, 'GET', url)).statusCode).toBe(404);
    const mic = await pedir(lider, 'POST', url, { nome: ' Microfone sem fio ', quantidade: 4 });
    expect(mic.statusCode).toBe(201);
    expect(mic.json()).toMatchObject({ nome: 'Microfone sem fio', quantidade: 4, estado: 'ok', nota: null });
    const cabo = (await pedir(lider, 'POST', url, { nome: 'Cabo P10' })).json();

    // A Ana não muda pelo banco nem pela rota da liderança, mas avisa defeito.
    await comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) => tx.execute(sql`update ministerio_equipamentos set nome = 'X' where id = ${cabo.id}`));
    expect((await pedir(lider, 'GET', url)).json().itens.find((e: { id: string }) => e.id === cabo.id).nome).toBe('Cabo P10');
    expect((await pedir(ana, 'PATCH', `${url}/${cabo.id}`, { estado: 'ok' })).statusCode).toBe(403);
    expect((await pedir(caio, 'POST', `${url}/${cabo.id}/defeito`, { nota: 'Chiando' })).statusCode).toBe(404);
    push.enviados.length = 0;
    const def = await pedir(ana, 'POST', `${url}/${cabo.id}/defeito`, { nota: 'Chiando quando mexe' });
    expect(def.statusCode).toBe(200);
    expect(def.json()).toMatchObject({ estado: 'defeito', nota: 'Chiando quando mexe', alteradoPor: expect.any(String) });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.filter((e) => e.endpoint.includes(`eq-lider-${rodada}`))).toHaveLength(1);

    // Com problema primeiro.
    const lista = (await pedir(ana, 'GET', url)).json();
    expect(lista).toMatchObject({ lideranca: false, comProblema: 1 });
    expect(lista.itens.map((e: { nome: string }) => e.nome)).toEqual(['Cabo P10', 'Microfone sem fio']);

    // A liderança empresta, conserta e volta para ok (a nota some).
    expect((await pedir(lider, 'PATCH', `${url}/${mic.json().id}`, { estado: 'emprestado', nota: 'Com o Jovens até domingo', devolverAte: '2026-12-20' })).json())
      .toMatchObject({ estado: 'emprestado', devolverAte: '2026-12-20' });
    expect((await pedir(ana, 'GET', url)).json().atrasados).toBe(1);
    // No resumo da semana: o emprestado que já devia ter voltado.
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id as string;
    expect(await comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => equipamentosComProblema(tx, new Date('2026-12-23T12:00:00Z'))))
      .toContain('Louvor: Microfone sem fio emprestado (Com o Jovens até domingo), devia ter voltado em 20/12.');
    // A data não vale fora de "emprestado".
    expect((await pedir(lider, 'PATCH', `${url}/${cabo.id}`, { devolverAte: '2026-12-30' })).json().devolverAte).toBeNull();
    expect((await pedir(lider, 'PATCH', `${url}/${cabo.id}`, { estado: 'ok' })).json()).toMatchObject({ estado: 'ok', nota: null });
    expect((await pedir(lider, 'GET', url)).json().comProblema).toBe(0);
    // Planilha: quem é do ministério baixa; quem é de fora não.
    const csv = await pedir(ana, 'GET', `${url}/planilha`);
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain('equipamentos-louvor.csv');
    expect(csv.body).toContain('Equipamento;Quantidade;Estado;Nota;Devolver até;Próxima revisão;Quem mexeu por último;Quando');
    expect(csv.body).toContain('Microfone sem fio;4;Emprestado;Com o Jovens até domingo;20/12/2026;');
    expect((await pedir(caio, 'GET', `${url}/planilha`)).statusCode).toBe(404);
    // Atenção por ministério: com o cabo com defeito de novo, a Ana vê o equipamento; o Caio (de fora) não vê nada.
    await pedir(ana, 'POST', `${url}/${cabo.id}/defeito`, { nota: 'Chiando de novo' });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/ministerios-atencao`)).json().itens)
      .toEqual([{ ministerioId: min, sugestoesNaoLidas: 0, equipamentosComProblema: 1, comprasEsperando: 0 }]);
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/ministerios-atencao`)).json().itens).toEqual([]);
    // A liderança vê também a sugestão não lida e o pedido de compra; a Ana não.
    await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/sugestoes`, { texto: 'Trocar o cabo de vez', anonima: true });
    await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/compras`, { item: 'Cabo P10 novo' });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios-atencao`)).json().itens)
      .toEqual([{ ministerioId: min, sugestoesNaoLidas: 1, equipamentosComProblema: 1, comprasEsperando: 1 }]);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/ministerios-atencao`)).json().itens[0]).toMatchObject({ sugestoesNaoLidas: 0, comprasEsperando: 0 });
    expect((await pedir(ana, 'DELETE', `${url}/${cabo.id}`)).statusCode).toBe(404);
    expect((await pedir(lider, 'DELETE', `${url}/${cabo.id}`)).statusCode).toBe(204);
  });
});
