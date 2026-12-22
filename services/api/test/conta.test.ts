import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { lerConfig } from '../src/config.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO, type Cenario } from './ajuda.js';

describe.skipIf(!temBanco)('excluir a conta', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let dono: pg.Client;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const revisao = { email: `revisao-${Date.now()}@exemplo.com`, codigo: '246810' };
  let c: Cenario;

  beforeAll(async () => {
    c = await prepararCenario();
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, contaDeRevisao: revisao, responsavel: { nome: 'Fulano & Cia', email: null } });
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
  });
  afterAll(async () => fechar());

  const contar = async (sql: string, ...p: unknown[]) => Number((await dono.query(`select count(*) n from ${sql}`, p)).rows[0].n);
  const previa = async (token: string) => (await app.inject({ url: '/v1/eu/exclusao', headers: { authorization: `Bearer ${token}` } })).json();
  const excluir = (token: string, email: string) =>
    app.inject({ method: 'DELETE', url: '/v1/eu', headers: { authorization: `Bearer ${token}` }, payload: { email } });
  const novaPessoa = async (nome: string, igreja: string, papel: string) => {
    const email = `${nome.toLowerCase()}-${c.rodada}@exemplo.com`;
    const id = (await dono.query('insert into usuarios (nome, email) values ($1, $2) returning id', [nome, email])).rows[0].id as string;
    const membro = (await dono.query('insert into membros (igreja_id, usuario_id, papel) values ($1, $2, $3) returning id', [igreja, id, papel])).rows[0].id as string;
    return { id, email, membro };
  };

  it('músico sai com tudo que é dele; a igreja e o histórico ficam, sem o nome', async () => {
    const p = await novaPessoa('Carla', c.igrejaA, 'musico');
    const escala = (await dono.query('insert into escalas (igreja_id, culto_id, membro_id, funcao) values ($1, $2, $3, $4) returning id', [c.igrejaA, c.cultoA, p.membro, 'Voz'])).rows[0].id;
    await dono.query(`insert into auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, depois, via)
      values ($1, $2, 'presenca', 'escalas', $3, '{"quem":"Carla","presente":true}', 'api')`, [c.igrejaA, c.usuarioA, escala]);
    const token = await logar(app, enviador, p.email);
    expect(await previa(token)).toEqual({ igrejasApagadas: [], igrejasSemLider: [] });

    expect((await excluir(token, 'outro@exemplo.com')).statusCode).toBe(400);
    expect(await contar('usuarios where id = $1', p.id)).toBe(1);

    expect((await excluir(token, p.email.toUpperCase())).statusCode).toBe(204);
    expect(await contar('usuarios where id = $1', p.id)).toBe(0);
    expect(await contar('membros where id = $1', p.membro)).toBe(0);
    expect(await contar('escalas where id = $1', escala)).toBe(0);
    expect(await contar('sessoes where usuario_id = $1', p.id)).toBe(0);
    expect(await contar('codigos_login where email = $1', p.email)).toBe(0);
    expect((await dono.query('select depois from auditoria where entidade_id = $1', [escala])).rows).toEqual([{ depois: { presente: true } }]);
    expect(await contar('igrejas where id = $1', c.igrejaA)).toBe(1);
    expect((await app.inject({ url: '/v1/eu', headers: { authorization: `Bearer ${token}` } })).statusCode).toBe(401);
  });

  it('única liderança com outras pessoas na igreja: não exclui e diz qual igreja', async () => {
    await novaPessoa('Davi', c.igrejaB, 'musico');
    const email = `bruno-${c.rodada}@exemplo.com`;
    const token = await logar(app, enviador, email);
    expect(await previa(token)).toEqual({ igrejasApagadas: [], igrejasSemLider: [{ id: c.igrejaB, nome: `Igreja B ${c.rodada}` }] });
    expect((await excluir(token, email)).statusCode).toBe(409);
    expect(await contar('usuarios where id = $1', c.usuarioB)).toBe(1);

    await novaPessoa('Ester', c.igrejaB, 'admin');
    expect((await excluir(token, email)).statusCode).toBe(204);
    expect(await contar('igrejas where id = $1', c.igrejaB)).toBe(1);
  });

  it('sozinho na igreja: a igreja sai junto, mesmo com repertório montado, e a outra igreja não muda', async () => {
    const email = `ana-${c.rodada}@exemplo.com`;
    const rep = (await dono.query('insert into repertorios (igreja_id, culto_id, nome) values ($1, $2, $3) returning id', [c.igrejaA, c.cultoA, 'Culto'])).rows[0].id;
    await dono.query('insert into repertorio_itens (igreja_id, repertorio_id, musica_id, ordem) values ($1, $2, $3, 1)', [c.igrejaA, rep, c.musicaDeA]);
    const token = await logar(app, enviador, email);
    expect((await previa(token)).igrejasApagadas).toEqual([{ id: c.igrejaA, nome: `Igreja A ${c.rodada}` }]);
    expect((await excluir(token, email)).statusCode).toBe(204);
    expect(await contar('igrejas where id = $1', c.igrejaA)).toBe(0);
    expect(await contar('musicas where id = $1', c.musicaDeA)).toBe(0);
    expect(await contar('musicas where id = any($1)', [c.musicaDeB, c.musicaPublica])).toBe(2);
  });

  it('sem login não exclui', async () => {
    expect((await app.inject({ method: 'DELETE', url: '/v1/eu', payload: { email: 'a@b.c' } })).statusCode).toBe(401);
  });

  it('privacidade e termos abrem sem login, com o responsável escapado', async () => {
    for (const url of ['/privacidade', '/termos']) {
      const r = await app.inject({ url });
      expect(r.statusCode).toBe(200);
      expect(r.headers['content-type']).toContain('text/html');
      expect(r.body).toContain('Fulano &amp; Cia');
      expect(r.body).toContain('/excluir-conta');
    }
  });

  it('a conta de revisão entra com o código fixo, sem e-mail; as outras não', async () => {
    const entrar = (email: string) => app.inject({ method: 'POST', url: '/v1/auth/entrar', payload: { email, codigo: revisao.codigo } });
    expect((await entrar(revisao.email)).statusCode).toBe(401); // ainda precisa pedir o código
    await app.inject({ method: 'POST', url: '/v1/auth/codigo', payload: { email: revisao.email } });
    expect(enviador.ultimo.has(revisao.email)).toBe(false);
    expect((await entrar(revisao.email)).statusCode).toBe(200);

    const outra = `outra-${c.rodada}@exemplo.com`;
    await app.inject({ method: 'POST', url: '/v1/auth/codigo', payload: { email: outra } });
    expect(enviador.ultimo.has(outra)).toBe(true);
  });
});

describe('configuração da conta de revisão', () => {
  const base = { DATABASE_URL_APP: 'postgres://x', SEGREDO_LOGIN: 'x'.repeat(32) };
  it('fica desligada sem as variáveis e recusa pela metade', () => {
    expect(lerConfig(base).contaDeRevisao).toBeNull();
    expect(lerConfig({ ...base, REVISAO_EMAIL: 'A@b.c', REVISAO_CODIGO: '123456' }).contaDeRevisao).toEqual({ email: 'a@b.c', codigo: '123456' });
    expect(() => lerConfig({ ...base, REVISAO_EMAIL: 'a@b.c' })).toThrow('REVISAO_CODIGO');
    expect(() => lerConfig({ ...base, REVISAO_EMAIL: 'a@b.c', REVISAO_CODIGO: '123' })).toThrow('REVISAO_CODIGO');
  });
});
