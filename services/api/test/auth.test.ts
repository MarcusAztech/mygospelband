import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO, type Cenario } from './ajuda.js';

describe.skipIf(!temBanco)('login por e-mail com código', () => {
  let c: Cenario;
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const novoEmail = () => `pessoa-${randomUUID().slice(0, 8)}@exemplo.com`;

  const pedir = (email: string) => app.inject({ method: 'POST', url: '/v1/auth/codigo', payload: { email } });
  const entrar = (email: string, codigo: string) =>
    app.inject({ method: 'POST', url: '/v1/auth/entrar', payload: { email, codigo } });
  const eu = (token?: string) =>
    app.inject({ method: 'GET', url: '/v1/eu', headers: token ? { authorization: `Bearer ${token}` } : {} });
  const errado = (codigo: string) => (codigo === '000000' ? '111111' : '000000');

  beforeAll(async () => {
    c = await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => {
      await app.close();
      await pool.end();
    };
  });
  afterAll(async () => {
    await fechar?.();
  });

  it('cria a conta no primeiro acesso e devolve uma sessão que funciona', async () => {
    const email = novoEmail();
    expect((await pedir(email)).statusCode).toBe(202);
    const r = await entrar(email, enviador.ultimo.get(email)!);
    expect(r.statusCode).toBe(200);
    const sessao = r.json();
    expect(sessao).toMatchObject({ contaNova: true, usuario: { email } });

    const quem = await eu(sessao.token);
    expect(quem.statusCode).toBe(200);
    expect(quem.json()).toMatchObject({ usuario: { email }, igrejas: [] });
  });

  it('no segundo acesso reconhece a conta, sem diferenciar maiúsculas', async () => {
    const email = novoEmail();
    await pedir(email);
    await entrar(email, enviador.ultimo.get(email)!);
    await pedir(email.toUpperCase());
    const r = await entrar(email.toUpperCase(), enviador.ultimo.get(email)!);
    expect(r.statusCode).toBe(200);
    expect(r.json().contaNova).toBe(false);
  });

  it('lista as igrejas de quem já é membro', async () => {
    const email = `ana-${c.rodada}@exemplo.com`;
    await pedir(email);
    const { token } = (await entrar(email, enviador.ultimo.get(email)!)).json();
    expect((await eu(token)).json().igrejas).toEqual([{ id: c.igrejaA, nome: `Igreja A ${c.rodada}`, papel: 'lider', cor: null, instrumentos: [], maxPorMes: null, minPorMes: null, juntoCom: [] }]);
  });

  it('recusa código errado e o código não serve duas vezes', async () => {
    const email = novoEmail();
    await pedir(email);
    const codigo = enviador.ultimo.get(email)!;
    expect((await entrar(email, errado(codigo))).statusCode).toBe(401);
    expect((await entrar(email, codigo)).statusCode).toBe(200);
    expect((await entrar(email, codigo)).statusCode).toBe(401);
  });

  it('o código morre depois de 5 tentativas erradas', async () => {
    const email = novoEmail();
    await pedir(email);
    const codigo = enviador.ultimo.get(email)!;
    for (let i = 0; i < 5; i++) await entrar(email, errado(codigo));
    expect((await entrar(email, codigo)).statusCode).toBe(401);
  });

  it('um código novo invalida o anterior', async () => {
    const email = novoEmail();
    await pedir(email);
    const primeiro = enviador.ultimo.get(email)!;
    await pedir(email);
    const segundo = enviador.ultimo.get(email)!;
    if (primeiro !== segundo) expect((await entrar(email, primeiro)).statusCode).toBe(401);
    expect((await entrar(email, segundo)).statusCode).toBe(200);
  });

  it('limita a 5 códigos por e-mail por hora', async () => {
    const email = novoEmail();
    for (let i = 0; i < 5; i++) expect((await pedir(email)).statusCode).toBe(202);
    expect((await pedir(email)).statusCode).toBe(429);
  });

  it('código vencido não vale', async () => {
    const email = novoEmail();
    await pedir(email);
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    await dono.query(`update codigos_login set expira_em = now() - interval '1 second' where email = $1`, [email]);
    await dono.end();
    expect((await entrar(email, enviador.ultimo.get(email)!)).statusCode).toBe(401);
  });

  it('sem token, com token inventado ou depois de sair, /v1/eu responde 401', async () => {
    expect((await eu()).statusCode).toBe(401);
    expect((await eu('inventado')).statusCode).toBe(401);
    const email = novoEmail();
    await pedir(email);
    const { token } = (await entrar(email, enviador.ultimo.get(email)!)).json();
    const sair = await app.inject({ method: 'POST', url: '/v1/auth/sair', headers: { authorization: `Bearer ${token}` } });
    expect(sair.statusCode).toBe(204);
    expect((await eu(token)).statusCode).toBe(401);
  });

  it('limita os pedidos de login por IP', async () => {
    const { banco, pool } = criarBanco(URL_APP!);
    const apertado = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 2 });
    try {
      const tentar = () => apertado.inject({ method: 'POST', url: '/v1/auth/entrar', payload: { email: novoEmail(), codigo: '123456' } });
      expect((await tentar()).statusCode).toBe(401);
      expect((await tentar()).statusCode).toBe(401);
      const bloqueado = await tentar();
      expect(bloqueado.statusCode).toBe(429);
      expect(bloqueado.json()).toMatchObject({ erro: 'muitos_pedidos' });
    } finally {
      await apertado.close();
      await pool.end();
    }
  });

  it('o usuário da API não lê códigos nem sessões direto nas tabelas', async () => {
    const appDb = new pg.Client({ connectionString: URL_APP });
    await appDb.connect();
    try {
      await expect(appDb.query('select * from codigos_login')).rejects.toThrow(/permission denied/);
      expect((await appDb.query('select * from sessoes')).rowCount).toBe(0);
    } finally {
      await appDb.end();
    }
  });

  it('o banco não guarda o código nem o token em texto', async () => {
    const email = novoEmail();
    await pedir(email);
    const codigo = enviador.ultimo.get(email)!;
    const { token } = (await entrar(email, codigo)).json();
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const cods = await dono.query(`select hash from codigos_login where email = $1`, [email]);
    const sess = await dono.query(`select token_hash from sessoes where token_hash = $1`, [token]);
    await dono.end();
    expect(cods.rows.every((r) => !r.hash.includes(codigo))).toBe(true);
    expect(sess.rowCount).toBe(0);
  });
});
