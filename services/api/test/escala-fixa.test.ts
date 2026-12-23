import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('escala fixa do ministério', () => {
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

  it('a liderança fixa alguém num dia e a sugestão e o "Montar o mês" põem essa pessoa primeiro', async () => {
    const conta = (n: string) => logar(app, enviador, `ef-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia, caio] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Fixa ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mAna, mBia, mCaio] = [await membro(ana), await membro(bia), await membro(caio)];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor', vagas: [{ instrumento: 'violao', quantidade: 1 }] })).json().id;
    const salvo = await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}`, { nome: 'Louvor', boasVindas: '  Que bom ter você!  Ensaio é sábado às 16h.  ' });
    expect(salvo.json().boasVindas).toBe('Que bom ter você!  Ensaio é sábado às 16h.');
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: mAna, instrumentos: ['violao'] }, { membroId: mBia, instrumentos: ['violao'] },
    ] });
    // Ana toca mais vezes: sem regra fixa, o rodízio escolheria a Bia.
    const data = new Date(Date.now() + 10 * 86_400_000);
    const codigos = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const diaBrasilia = new Date(data.getTime() - 3 * 3600_000).getUTCDay();
    const regra = `FREQ=WEEKLY;BYDAY=${codigos[diaBrasilia]}`;
    const antigo = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() - 5 * 86_400_000).toISOString(), ministerioId: min })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${antigo}/escala`, { membroId: mAna, funcao: 'Violão' });
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: data.toISOString(), ministerioId: min })).json().id;
    const sugestao = async () => (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/sugestao`)).json().sugestoes as { membroId: string; motivo: string }[];
    expect((await sugestao())[0]!.membroId).toBe(mBia);

    const aparelho = `ef-${rodada}`;
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/${aparelho}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const url = `/igrejas/${igreja}/ministerios/${min}/escalas-fixas`;
    expect((await pedir(ana, 'POST', url, { membroId: mAna, instrumento: 'violao', recorrencia: regra })).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', url, { membroId: mCaio, instrumento: 'violao', recorrencia: regra })).statusCode).toBe(422);
    expect((await pedir(lider, 'POST', url, { membroId: mAna, instrumento: 'violao', recorrencia: 'FREQ=DAILY' })).statusCode).toBe(400);
    const r = await pedir(lider, 'POST', url, { membroId: mAna, instrumento: 'violao', recorrencia: regra });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ membroId: mAna, instrumento: 'violao', descricao: expect.stringMatching(/^Tod[oa] /) });
    expect((await pedir(lider, 'POST', url, { membroId: mAna, instrumento: 'violao', recorrencia: regra })).statusCode).toBe(409);
    expect((await pedir(bia, 'GET', url)).json().itens).toHaveLength(1);
    const meus = (await pedir(ana, 'GET', `/igrejas/${igreja}/eu/lugares-fixos`)).json().itens;
    expect(meus).toEqual([expect.objectContaining({ ministerioId: min, ministerio: 'Louvor', instrumento: 'violao' })]);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/lugares-fixos`)).json().itens).toEqual([]);
    await new Promise((r) => setTimeout(r, 50));
    const carga = push.enviados.find((e) => e.endpoint.endsWith(aparelho))?.carga as { titulo: string; corpo: string } | undefined;
    expect(carga?.titulo).toBe('Você tem lugar fixo na escala');
    expect(carga?.corpo).toMatch(/^Violão · Louvor: tod[oa] .+\. Nesses dias/);

    const [s] = await sugestao();
    expect(s!.membroId).toBe(mAna);
    expect(s!.motivo).toMatch(/^escala fixa: tod[oa] /);

    // Bia também tem lugar fixo nesse dia, mas marcou que não pode: o "Montar o mês" conta por quê ficou de fora.
    await pedir(lider, 'POST', url, { membroId: mBia, instrumento: 'violao', recorrencia: regra });
    await pedir(bia, 'POST', `/igrejas/${igreja}/indisponibilidades`, {
      inicio: new Date(data.getTime() - 3600_000).toISOString(), fim: new Date(data.getTime() + 3600_000).toISOString() });
    // A liderança fica sabendo no celular que a Bia tirou um dia de lugar fixo.
    const aparelhoLider = `efl-${rodada}`;
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/${aparelhoLider}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(bia, 'POST', `/igrejas/${igreja}/indisponibilidades`, {
      inicio: new Date(data.getTime() - 1800_000).toISOString(), fim: new Date(data.getTime() + 1800_000).toISOString() });
    await new Promise((ok) => setTimeout(ok, 50));
    const aviso = push.enviados.find((e) => e.endpoint.endsWith(aparelhoLider))?.carga as { titulo: string; corpo: string } | undefined;
    expect(aviso?.titulo).toMatch(/não pode num dia de lugar fixo$/);
    expect(aviso?.corpo).toMatch(/^Violão · Louvor em \d\d\/\d\d\. Vale ver quem cobre\.$/);
    const foraUrl = `/igrejas/${igreja}/ministerios/${min}/lugares-fixos-fora`;
    // Antes de montar o mês, a Ana ainda não está na escala e a Bia marcou que não pode.
    expect((await pedir(lider, 'GET', foraUrl)).json().itens.map((f: { motivo: string }) => f.motivo).sort()).toEqual(['nao_pode', 'outro']);
    expect((await pedir(bia, 'GET', foraUrl)).statusCode).toBe(403);
    const mes = new Date(data.getTime() - 3 * 3600_000).toISOString().slice(0, 7);
    const p = await pedir(lider, 'POST', `/igrejas/${igreja}/escala-do-mes/preencher`, { mes, ministerioId: min });
    expect(p.statusCode).toBe(200);
    expect(p.json().fixosFora).toEqual([expect.objectContaining({ cultoId: culto, funcao: 'Violão', motivo: 'nao_pode' })]);
    const escala = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((c: { id: string }) => c.id === culto).escala;
    expect(escala.map((e: { membroId: string }) => e.membroId)).toEqual([mAna]);
    expect(escala[0].fixo).toMatch(/^Tod[oa] /);
    expect((await pedir(lider, 'GET', foraUrl)).json().itens).toEqual([expect.objectContaining({ cultoId: culto, motivo: 'nao_pode' })]);

    const historico = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(historico.some((f: string) => /lugar fixo no violão: tod[oa] /.test(f))).toBe(true);
    const ficha = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros/${mAna}/ficha`)).json();
    expect(ficha.lugaresFixos).toEqual([expect.stringMatching(/^Violão · Louvor: tod[oa] /)]);
    expect(ficha.ministerios).toContain('Louvor (Violão) · chegou neste mês');
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/lugares-fixos`)).json().itens).toHaveLength(1);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/escalas-fixas/${r.json().id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', url)).json().itens).toHaveLength(1);

    // A Bia sai do ministério: o lugar fixo dela deixa de valer e a liderança recebe aviso no celular.
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/ministerios/${min}/sair`)).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', url)).json().itens).toEqual([]);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/lugares-fixos`)).json().itens).toEqual([]);
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/ministerios/${min}/sair`)).statusCode).toBe(404);
    await new Promise((ok) => setTimeout(ok, 50));
    const saiu = push.enviados.filter((e) => e.endpoint.endsWith(aparelhoLider)).map((e) => e.carga as { titulo: string; corpo: string }).at(-1);
    expect(saiu?.titulo).toMatch(/ saiu do Louvor$/);
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(hist.some((f: string) => /saiu do ministério Louvor/.test(f))).toBe(true);

    // A liderança põe a Bia de volta: ela recebe aviso e o lugar fixo dela volta a valer.
    const aparelhoBia = `efb-${rodada}`;
    await pedir(bia, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/${aparelhoBia}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: mAna, instrumentos: ['violao'] }, { membroId: mBia, instrumentos: ['violao'] },
    ] });
    await new Promise((ok) => setTimeout(ok, 50));
    const entrou = push.enviados.find((e) => e.endpoint.endsWith(aparelhoBia))?.carga as { titulo: string; corpo: string } | undefined;
    expect(entrou?.titulo).toBe('Você agora faz parte do Louvor');
    expect(entrou?.corpo).toBe('Que bom ter você! Ensaio é sábado às 16h.');
    expect((await pedir(lider, 'GET', url)).json().itens).toHaveLength(1);
    // Quem já estava (Ana) não recebe de novo.
    expect(push.enviados.filter((e) => e.endpoint.endsWith(aparelho) && (e.carga as { titulo: string }).titulo.startsWith('Você agora'))).toHaveLength(0);
  });
});
