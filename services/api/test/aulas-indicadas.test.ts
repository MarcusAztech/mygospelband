import { randomUUID } from 'node:crypto';
import { AulasDaIgreja, AulasIndicadas, IndicacaoEmGrupo, MinhasAulasIndicadas, TreinoDoDia } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco, type Banco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('aulas indicadas pela liderança', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let fora: string;
  let igreja: string; let outra: string; let anaId: string; let membroAna: string; let membroBia: string; let daAna: string;
  const indicar = (token: string, aulaId: string, recado?: string) => pedir(token, 'POST', daAna, { aulaId, ...(recado === undefined ? {} : { recado }) });
  const tocar = async (t: string, nota: number) => expect((await pedir(t, 'POST', '/aulas/baixo-1-2/resultado', { nota })).statusCode).toBe(200);
  const daIgreja = async () => AulasIndicadas.parse((await pedir(lider, 'GET', daAna)).json()).itens;
  const minhas = async (t: string) => MinhasAulasIndicadas.parse((await pedir(t, 'GET', '/eu/aulas-indicadas')).json()).itens;
  const dia = async (t: string) => TreinoDoDia.parse((await pedir(t, 'GET', '/treino-do-dia')).json());

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `ind-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Indica ${rodada}` })).json().id;
    outra = (await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idDe = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    anaId = await idDe(ana);
    membroAna = membros.find((m) => m.usuarioId === anaId)!.id;
    const biaId = await idDe(bia);
    membroBia = membros.find((m) => m.usuarioId === biaId)!.id;
    daAna = `/igrejas/${igreja}/membros/${membroAna}/aulas-indicadas`;
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/ind-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança indica, só para quem é da igreja e só aula que existe', async () => {
    expect((await app.inject({ url: `/v1${daAna}` })).statusCode).toBe(401);
    expect((await indicar(ana, 'baixo-1-2')).statusCode).toBe(403);
    expect((await indicar(fora, 'baixo-1-2')).statusCode).toBe(404);
    expect((await pedir(fora, 'POST', `/igrejas/${outra}/membros/${membroAna}/aulas-indicadas`, { aulaId: 'baixo-1-2' })).statusCode).toBe(404);
    expect((await indicar(lider, 'baixo-9-9')).statusCode).toBe(422);
    expect((await indicar(lider, 'baixo-1-2', 'x'.repeat(201))).statusCode).toBe(400);
    expect((await pedir(bia, 'GET', daAna)).statusCode).toBe(403);
    expect(await daIgreja()).toEqual([]);
  });

  it('quem recebeu é avisado e vê a aula na frente do treino de hoje, mesmo sem nivelar', async () => {
    expect((await dia(ana)).precisaNivelar).toBe(true);
    const r = await indicar(lider, 'baixo-1-2', '  Para o culto de domingo.  ');
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ aulaId: 'baixo-1-2', instrumento: 'baixo', recado: 'Para o culto de domingo.', feitaEm: null });
    expect((await indicar(lider, 'baixo-1-2')).statusCode).toBe(409);
    await new Promise((ok) => setTimeout(ok, 50));
    const carga = push.enviados.find((e) => e.endpoint.endsWith(`ind-${rodada}`))?.carga;
    expect(carga).toMatchObject({ titulo: 'Uma aula para você', url: '/aula/baixo-1-2' });
    const t = await dia(ana);
    expect(t.precisaNivelar).toBe(false);
    expect(t.itens[0]).toMatchObject({ tipo: 'aula', aulaId: 'baixo-1-2', feito: false });
    expect(t.itens[0]!.motivo).toContain('Para o culto de domingo.');
    expect(t.itens.filter((i) => i.tipo !== 'musica' && i.aulaId === 'baixo-1-2')).toHaveLength(1);
    expect((await minhas(ana)).map((i) => [i.aulaId, i.igreja])).toEqual([['baixo-1-2', `Indica ${rodada}`]]);
    expect(await minhas(bia)).toEqual([]);
    expect((await dia(bia)).precisaNivelar).toBe(true);
  });

  it('passar na aula marca como feita; nota baixa não marca, e a liderança nunca recebe a nota', async () => {
    await tocar(ana, 40);
    expect((await daIgreja())[0]!.feitaEm).toBeNull();
    // A mesma aula feita por outra pessoa não conta.
    await tocar(bia, 90);
    expect((await daIgreja())[0]!.feitaEm).toBeNull();
    await tocar(ana, 85);
    const resposta = await pedir(lider, 'GET', daAna);
    expect(resposta.json().itens[0].feitaEm).not.toBeNull();
    expect(Object.keys(resposta.json().itens[0]).sort()).toEqual(['aulaId', 'criadoEm', 'feitaEm', 'id', 'indicadaPor', 'instrumento', 'recado', 'titulo']);
    expect(await minhas(ana)).toEqual([]);
    // Depois de feita, dá para pedir de novo.
    expect((await indicar(lider, 'baixo-1-2')).statusCode).toBe(201);
  });

  it('a liderança retira, e o limite segura uma lista sem fim', async () => {
    const aberta = (await daIgreja()).find((i) => !i.feitaEm)!;
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/aulas-indicadas/${aberta.id}`)).statusCode).toBe(403);
    expect((await pedir(fora, 'DELETE', `/igrejas/${outra}/aulas-indicadas/${aberta.id}`)).statusCode).toBe(404);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/aulas-indicadas/${aberta.id}`)).statusCode).toBe(204);
    expect(await minhas(ana)).toEqual([]);
    const aulas = ['violao', 'guitarra', 'bateria'].flatMap((i) => [1, 2, 3].map((n) => `${i}-1-${n}`));
    for (const a of [...aulas, 'baixo-1-1']) expect((await indicar(lider, a)).statusCode).toBe(201);
    expect((await indicar(lider, 'baixo-1-3')).statusCode).toBe(422);
  });

  it('indica a várias pessoas de uma vez, pula quem já tem e mostra quem fez, sem a nota', async () => {
    const url = `/igrejas/${igreja}/aulas-indicadas`;
    const corpo = { aulaId: 'violao-1-1', membroIds: [membroAna, membroBia, membroBia], recado: 'Todos juntos' };
    expect((await pedir(ana, 'POST', url, corpo)).statusCode).toBe(403);
    expect((await pedir(ana, 'GET', url)).statusCode).toBe(403);
    expect((await pedir(fora, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', url, { ...corpo, membroIds: [] })).statusCode).toBe(400);
    expect((await pedir(lider, 'POST', url, { ...corpo, aulaId: 'violao-9-9' })).statusCode).toBe(422);
    // Uma pessoa de fora da igreja no meio: nada é gravado.
    expect((await pedir(lider, 'POST', url, { ...corpo, membroIds: [membroBia, randomUUID()] })).statusCode).toBe(404);
    expect(await minhas(bia)).toEqual([]);
    // Ana está com dez abertas, e uma delas já é esta aula.
    const r = await pedir(lider, 'POST', url, corpo);
    expect(r.statusCode).toBe(201);
    expect(IndicacaoEmGrupo.parse(r.json())).toMatchObject({ indicadas: 1, puladas: [{ membroId: membroAna, motivo: 'ja_indicada' }] });
    const outra = await pedir(lider, 'POST', url, { ...corpo, aulaId: 'teclado-1-1' });
    expect(outra.json()).toMatchObject({ indicadas: 1, puladas: [{ membroId: membroAna, motivo: 'demais' }] });
    expect((await minhas(bia)).map((i) => [i.aulaId, i.recado])).toEqual([['violao-1-1', 'Todos juntos'], ['teclado-1-1', 'Todos juntos']]);

    expect((await pedir(bia, 'POST', '/aulas/violao-1-1/resultado', { nota: 77 })).statusCode).toBe(200);
    const lista = await pedir(lider, 'GET', url);
    const violao = AulasDaIgreja.parse(lista.json()).itens.find((i) => i.aulaId === 'violao-1-1')!;
    expect(violao).toMatchObject({ instrumento: 'violao', feitas: 1 });
    expect(violao.pessoas.map((p) => [p.membroId, p.feitaEm !== null])).toEqual([[membroAna, false], [membroBia, true]]);
    expect(Object.keys(lista.json().itens[0].pessoas[0]).sort()).toEqual(['feitaEm', 'membroId', 'nome']);
  });

  it('o banco não deixa o membro marcar, criar nem ler a de outro por fora da API', async () => {
    const ctx = { usuarioId: anaId, igrejaId: igreja };
    await expect(comContexto(banco, ctx, (tx) => tx.execute(sql`UPDATE aulas_indicadas SET feita_em = now()`))).rejects.toThrow();
    const apagou = await comContexto(banco, ctx, (tx) => tx.execute(sql`DELETE FROM aulas_indicadas`));
    expect(apagou.rowCount).toBe(0);
    await expect(comContexto(banco, ctx, (tx) => tx.execute(
      sql`INSERT INTO aulas_indicadas (igreja_id, membro_id, aula_id) VALUES (${igreja}, ${membroBia}, 'baixo-1-1')`))).rejects.toThrow();
    const daBia = await comContexto(banco, { usuarioId: (await pedir(bia, 'GET', '/eu')).json().usuario.id, igrejaId: igreja }, (tx) => tx.execute(sql`SELECT * FROM aulas_indicadas`));
    expect(daBia.rows.length).toBeGreaterThan(0);
    expect(new Set(daBia.rows.map((x) => x.membro_id))).toEqual(new Set([membroBia]));
  });

  it('quem sai da igreja deixa de ver as indicações dela', async () => {
    expect((await minhas(ana)).length).toBe(10);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/membros/${membroAna}`)).statusCode).toBeLessThan(300);
    expect(await minhas(ana)).toEqual([]);
  });
});
