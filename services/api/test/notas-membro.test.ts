import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';


describe.skipIf(!temBanco)('notas da liderança sobre uma pessoa', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: new EnviadorPushMemoria() } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança lê e escreve, e a pessoa não vê as notas sobre ela', async () => {
    const conta = (n: string) => logar(app, enviador, `nm-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('fora')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Notas ${rodada}` })).json().id;
    const outra = (await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mLider, mAna, mBia] = [await membro(lider), await membro(ana), await membro(bia)];
    // Bia vira líder também.
    await pedir(lider, 'PATCH', `/igrejas/${igreja}/membros/${mBia}`, { papel: 'lider' });

    const url = `/igrejas/${igreja}/membros/${mAna}/notas`;
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/membros/${mBia}/notas`, { texto: 'x' })).statusCode).toBe(403);
    const n = await pedir(lider, 'POST', url, { texto: '  Prefere domingo à noite; aprendendo baixo.  ' });
    expect(n.statusCode).toBe(201);
    expect(n.json()).toMatchObject({ texto: 'Prefere domingo à noite; aprendendo baixo.', minha: true });
    expect((await pedir(bia, 'GET', url)).json().itens).toEqual([expect.objectContaining({ texto: 'Prefere domingo à noite; aprendendo baixo.', minha: false })]);
    // Nota sobre a Bia: ela, mesmo líder, não vê nem escreve sobre si.
    await pedir(lider, 'POST', `/igrejas/${igreja}/membros/${mBia}/notas`, { texto: 'Liderou bem o ensaio' });
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/membros/${mBia}/notas`)).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/membros/${mLider}/notas`, { texto: 'eu' })).statusCode).toBe(404);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/membros/${mBia}/notas`)).json().itens).toHaveLength(1);
    // Outra igreja não alcança.
    expect((await pedir(fora, 'GET', `/igrejas/${outra}/membros/${mAna}/notas`)).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', url, { texto: 'x'.repeat(1001) })).statusCode).toBe(400);
    expect(JSON.stringify((await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json())).toMatch(/escreveu uma nota sobre/);
    expect(JSON.stringify((await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json())).not.toMatch(/domingo à noite/);
    expect((await pedir(bia, 'DELETE', `/igrejas/${igreja}/notas-membro/${n.json().id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', url)).json().itens).toEqual([]);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/notas-membro/${n.json().id}`)).statusCode).toBe(404);
  });

  it('planilha das pessoas: só liderança, sem e-mail, filtro por ministério', async () => {
    const conta = (n: string) => logar(app, enviador, `pl-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia] = [await conta('lider'), await conta('ana'), await conta('bia')];
    await pedir(lider, 'PUT', '/eu/nome', { nome: 'Líder Planilha' });
    await pedir(ana, 'PUT', '/eu/nome', { nome: '=Ana' });
    await pedir(ana, 'PUT', '/eu/aniversario', { aniversario: '03-15' });
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Planilha ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idAna = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Coral Jovem' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: membros.find((m) => m.usuarioId === idAna)!.id, instrumentos: ['voz', 'violao'] }] });

    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/membros/planilha`)).statusCode).toBe(403);
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/membros/planilha`);
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/csv/);
    const linhas = r.body.replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(linhas[0]).toBe('Nome;Papel;Ministérios;Instrumentos;Aniversário;Até quantas vezes por mês;Quer tocar pelo menos');
    expect(linhas).toHaveLength(4);
    const daAna = linhas.find((l) => l.startsWith("'=Ana"))!;
    expect(daAna).toContain('Coral Jovem');
    expect(daAna).toContain('Voz, Violão');
    expect(daAna).toContain('15/03');
    expect(r.body).not.toMatch(/@exemplo\.com/);
    const doCoral = await pedir(lider, 'GET', `/igrejas/${igreja}/membros/planilha?ministerio=${min}`);
    expect(doCoral.headers['content-disposition']).toContain('pessoas-coral-jovem.csv');
    expect(doCoral.body.trim().split('\r\n')).toHaveLength(2);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/membros/planilha?ministerio=${randomUUID()}`)).statusCode).toBe(404);
  });
});
