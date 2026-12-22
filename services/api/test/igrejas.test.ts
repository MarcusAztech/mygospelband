import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';
import { migrar } from '../src/db/migrar.js';

describe.skipIf(!temBanco)('igrejas e convites', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const email = (nome: string) => `${nome}-${rodada}@exemplo.com`;
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });

  let lider: string;
  let musico: string;
  let estranho: string;
  let igrejaId: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => {
      await app.close();
      await pool.end();
    };
    lider = await logar(app, enviador, email('lider'));
    musico = await logar(app, enviador, email('musico'));
    estranho = await logar(app, enviador, email('estranho'));
  });
  afterAll(async () => {
    await fechar?.();
  });

  const criarConvite = (token: string, corpo: object = {}) =>
    app.inject({ method: 'POST', url: `/v1/igrejas/${igrejaId}/convites`, headers: auth(token), payload: corpo });
  const aceitar = (token: string, codigo: string) =>
    app.inject({ method: 'POST', url: '/v1/convites/aceitar', headers: auth(token), payload: { codigo } });
  const membros = (token: string) =>
    app.inject({ method: 'GET', url: `/v1/igrejas/${igrejaId}/membros`, headers: auth(token) });

  it('quem cria a igreja vira líder', async () => {
    const r = await app.inject({ method: 'POST', url: '/v1/igrejas', headers: auth(lider),
      payload: { nome: `Igreja Cên Teste ${rodada}` } });
    expect(r.statusCode).toBe(201);
    igrejaId = r.json().id;
    expect(r.json().subdominio).toBe(`igreja-cen-teste-${rodada}`);
    const eu = await app.inject({ method: 'GET', url: '/v1/eu', headers: auth(lider) });
    expect(eu.json().igrejas).toEqual([{ id: igrejaId, nome: `Igreja Cên Teste ${rodada}`, papel: 'lider', cor: null, instrumentos: [], maxPorMes: null, minPorMes: null, juntoCom: [] }]);
  });

  it('nome repetido ganha um subdomínio diferente', async () => {
    const r = await app.inject({ method: 'POST', url: '/v1/igrejas', headers: auth(estranho),
      payload: { nome: `Igreja Cên Teste ${rodada}` } });
    expect(r.statusCode).toBe(201);
    expect(r.json().subdominio).toMatch(new RegExp(`^igreja-cen-teste-${rodada}-[a-z0-9]{4}$`));
    // A segunda igreja é de outra pessoa: o estranho continua fora da igreja do líder.
  });

  it('o líder convida e o músico entra pelo código (sem diferenciar maiúsculas)', async () => {
    const convite = await criarConvite(lider);
    expect(convite.statusCode).toBe(201);
    const { codigo, papel } = convite.json();
    expect(codigo).toMatch(/^[A-Z2-9]{8}$/);
    expect(papel).toBe('musico');

    const r = await aceitar(musico, codigo.toLowerCase());
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ igrejaId });
    // Aceitar de novo não duplica.
    expect((await aceitar(musico, codigo)).statusCode).toBe(200);

    const lista = (await membros(lider)).json().itens;
    expect(lista.map((m: { papel: string }) => m.papel).sort()).toEqual(['lider', 'musico']);
  });

  it('músico vê os membros mas não pode convidar', async () => {
    expect((await membros(musico)).statusCode).toBe(200);
    const r = await criarConvite(musico);
    expect(r.statusCode).toBe(403);
  });

  it('quem não é membro recebe 404, sem saber se a igreja existe', async () => {
    expect((await membros(estranho)).statusCode).toBe(404);
    expect((await criarConvite(estranho)).statusCode).toBe(404);
  });

  it('código inexistente ou vencido não funciona', async () => {
    expect((await aceitar(estranho, 'NAOEXISTE')).statusCode).toBe(404);
    const { codigo } = (await criarConvite(lider)).json();
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    await dono.query(`update convites set expira_em = now() - interval '1 second' where codigo = $1`, [codigo]);
    await dono.end();
    expect((await aceitar(estranho, codigo)).statusCode).toBe(404);
  });

  it('as ações ficam na auditoria', async () => {
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const r = await dono.query(`select acao, entidade from auditoria where igreja_id = $1 order by criado_em`, [igrejaId]);
    await dono.end();
    expect(r.rows.map((l) => `${l.acao}:${l.entidade}`)).toEqual(
      expect.arrayContaining(['criar:igrejas', 'criar:convites', 'aceitar_convite:membros']));
  });

  it('as rotas de igreja exigem login', async () => {
    const r = await app.inject({ method: 'POST', url: '/v1/igrejas', payload: { nome: 'Sem login' } });
    expect(r.statusCode).toBe(401);
  });
  it('a liderança define a cor da igreja e os membros recebem no /eu', async () => {
    const definir = (token: string, cor: string | null) =>
      app.inject({ method: 'PUT', url: `/v1/igrejas/${igrejaId}/identidade`, headers: auth(token), payload: { cor } });
    expect((await definir(lider, '#a3264b')).json()).toEqual({ cor: '#A3264B' });
    const eu = (await app.inject({ method: 'GET', url: '/v1/eu', headers: auth(musico) })).json();
    expect(eu.igrejas.find((i: { id: string }) => i.id === igrejaId).cor).toBe('#A3264B');
    expect((await definir(musico, '#000000')).statusCode).toBe(403);
    expect((await definir(lider, 'vermelho')).statusCode).toBe(400);
    expect((await definir(lider, null)).json()).toEqual({ cor: null });
  });

  it('liderança muda papéis e tira gente; a igreja nunca fica sem liderança; músico pode sair', async () => {
    const pedir = (token: string, method: 'PATCH' | 'DELETE', id: string, payload?: object) =>
      app.inject({ method, url: `/v1/igrejas/${igrejaId}/membros/${id}`, headers: auth(token), ...(payload ? { payload } : {}) });
    const lista = async () => (await membros(lider)).json().itens as { id: string; papel: string; usuarioId: string }[];
    const doLider = (await lista()).find((m) => m.papel === 'lider')!;
    const doMusico = (await lista()).find((m) => m.papel === 'musico')!;

    // O último líder não deixa a liderança nem sai.
    expect((await pedir(lider, 'PATCH', doLider.id, { papel: 'musico' })).statusCode).toBe(409);
    expect((await pedir(lider, 'DELETE', doLider.id)).statusCode).toBe(409);
    // Músico não muda papel; ninguém vira admin sem ser admin.
    expect((await pedir(musico, 'PATCH', doMusico.id, { papel: 'lider' })).statusCode).toBe(403);
    expect((await pedir(lider, 'PATCH', doMusico.id, { papel: 'admin' })).statusCode).toBe(403);
    // Músico não tira os outros.
    expect((await pedir(musico, 'DELETE', doLider.id)).statusCode).toBe(403);

    const promovido = await pedir(lider, 'PATCH', doMusico.id, { papel: 'lider' });
    expect(promovido.statusCode).toBe(200);
    expect(promovido.json()).toMatchObject({ id: doMusico.id, papel: 'lider' });
    // Com dois líderes, o primeiro pode voltar a ser músico.
    expect((await pedir(lider, 'PATCH', doLider.id, { papel: 'musico' })).statusCode).toBe(200);
    expect((await pedir(musico, 'PATCH', doLider.id, { papel: 'lider' })).statusCode).toBe(200);
    expect((await pedir(lider, 'PATCH', doMusico.id, { papel: 'musico' })).statusCode).toBe(200);

    // Outra igreja não acha o membro.
    const outra = (await app.inject({ method: 'GET', url: '/v1/eu', headers: auth(estranho) })).json().igrejas[0].id;
    expect((await app.inject({ method: 'DELETE', url: `/v1/igrejas/${outra}/membros/${doMusico.id}`, headers: auth(estranho) })).statusCode).toBe(404);

    // O músico sai sozinho; o histórico registra.
    expect((await pedir(musico, 'DELETE', doMusico.id)).statusCode).toBe(204);
    expect((await membros(musico)).statusCode).toBe(404);
    const frases = (await app.inject({ method: 'GET', url: `/v1/igrejas/${igrejaId}/historico`, headers: auth(lider) }))
      .json().itens.map((h: { frase: string }) => h.frase) as string[];
    expect(frases).toContain('saiu da igreja');
    expect(frases.some((f) => /^mudou .+ para liderança$/.test(f))).toBe(true);
  });

  it('cada um muda o próprio nome e marca o que toca', async () => {
    const put = (token: string, url: string, payload: object) => app.inject({ method: 'PUT', url: `/v1${url}`, headers: auth(token), payload });
    expect((await put(lider, '/eu/nome', { nome: ' Marcos Líder ' })).json()).toEqual({ nome: 'Marcos Líder' });
    expect((await put(lider, '/eu/nome', { nome: 'M' })).statusCode).toBe(400);
    const r = await put(lider, `/igrejas/${igrejaId}/eu/instrumentos`, { instrumentos: ['violao', 'voz'] });
    expect(r.statusCode).toBe(200);
    expect((await put(lider, `/igrejas/${igrejaId}/eu/instrumentos`, { instrumentos: ['voz', 'voz'] })).statusCode).toBe(400);
    expect((await put(estranho, `/igrejas/${igrejaId}/eu/instrumentos`, { instrumentos: ['voz'] })).statusCode).toBe(404);
    const eu = (await app.inject({ method: 'GET', url: '/v1/eu', headers: auth(lider) })).json();
    expect(eu.usuario.nome).toBe('Marcos Líder');
    expect(eu.igrejas.find((i: { id: string }) => i.id === igrejaId).instrumentos).toEqual(['violao', 'voz']);
    const lista = (await membros(lider)).json().itens as { nome: string; instrumentos: string[] }[];
    expect(lista.find((m) => m.nome === 'Marcos Líder')?.instrumentos).toEqual(['violao', 'voz']);
  });
});
