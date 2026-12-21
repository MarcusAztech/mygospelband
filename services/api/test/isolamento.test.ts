/**
 * Teste de vazamento entre igrejas (ADR 0007 da revisão crítica).
 * Roda a cada mudança no CI. Se uma tabela nova ficar sem RLS, ou se o usuário da API
 * conseguir ver ou gravar dados de outra igreja, este teste falha.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prepararCenario, temBanco, URL_APP, type Cenario } from './ajuda.js';

describe.skipIf(!temBanco)('isolamento entre igrejas', () => {
  let c: Cenario;
  let app: pg.Client;

  /** Roda `fn` como o usuário da API, numa transação com a igreja e o usuário definidos. */
  async function como<T>(igrejaId: string | null, usuarioId: string | null, fn: () => Promise<T>): Promise<T> {
    await app.query('begin');
    try {
      await app.query(`select set_config('app.igreja_id', $1, true), set_config('app.usuario_id', $2, true)`,
        [igrejaId ?? '', usuarioId ?? '']);
      return await fn();
    } finally {
      await app.query('rollback');
    }
  }
  const ids = async (sql: string, params: unknown[] = []) =>
    (await app.query(sql, params)).rows.map((r: { id: string }) => r.id);

  beforeAll(async () => {
    c = await prepararCenario();
    app = new pg.Client({ connectionString: URL_APP });
    await app.connect();
  });
  afterAll(async () => {
    await app?.end();
  });

  it('toda tabela do esquema público tem RLS ligado', async () => {
    const { rows } = await app.query(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity`);
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it('toda tabela com igreja_id tem ao menos uma política', async () => {
    const { rows } = await app.query(`
      select col.table_name from information_schema.columns col
      where col.table_schema = 'public' and col.column_name = 'igreja_id'
        and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = col.table_name)`);
    expect(rows.map((r) => r.table_name)).toEqual([]);
  });

  it('toda tabela com alterado_em tem o gatilho que atualiza a data', async () => {
    // Pelo catálogo do PostgreSQL: o information_schema esconde as tabelas em que o usuário da API não escreve.
    const { rows } = await app.query(`
      select c.relname as table_name from pg_class c join pg_namespace n on n.oid = c.relnamespace
        join pg_attribute a on a.attrelid = c.oid and a.attname = 'alterado_em' and not a.attisdropped
      where n.nspname = 'public' and c.relkind in ('r', 'p')
        and not exists (select 1 from pg_trigger t where t.tgrelid = c.oid and t.tgname = 'tocar_alterado_em')`);
    expect(rows.map((r) => r.table_name)).toEqual([]);
  });

  it('o usuário da API não é superusuário, não fura o RLS e não é dono de tabela', async () => {
    const { rows } = await app.query(`select rolsuper, rolbypassrls from pg_roles where rolname = current_user`);
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
    const donas = await app.query(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and pg_get_userbyid(c.relowner) = current_user`);
    expect(donas.rows).toEqual([]);
  });

  it('a igreja A vê só os próprios cultos', async () => {
    const vistos = await como(c.igrejaA, c.usuarioA, () =>
      ids(`select id from cultos where id = any($1)`, [[c.cultoA, c.cultoB]]));
    expect(vistos).toEqual([c.cultoA]);
  });

  it('sem igreja definida, nenhum dado de igreja aparece', async () => {
    const vistos = await como(null, null, () => ids(`select id from cultos where id = any($1)`, [[c.cultoA, c.cultoB]]));
    expect(vistos).toEqual([]);
  });

  it('a igreja A vê o catálogo público e as próprias músicas, mas não as da B', async () => {
    const vistos = await como(c.igrejaA, c.usuarioA, () =>
      ids(`select id from musicas where id = any($1)`, [[c.musicaPublica, c.musicaDeA, c.musicaDeB]]));
    expect(vistos.sort()).toEqual([c.musicaPublica, c.musicaDeA].sort());
  });

  it('a igreja A não consegue gravar um culto em nome da B', async () => {
    await expect(como(c.igrejaA, c.usuarioA, () =>
      app.query(`insert into cultos (igreja_id, data) values ($1, now())`, [c.igrejaB]))).rejects.toThrow(/row-level security/);
  });

  it('a igreja A não consegue alterar nem apagar dados da B', async () => {
    const alterados = await como(c.igrejaA, c.usuarioA, () =>
      app.query(`update cultos set local = 'invadido' where id = $1`, [c.cultoB]));
    expect(alterados.rowCount).toBe(0);
    const apagados = await como(c.igrejaA, c.usuarioA, () => app.query(`delete from musicas where id = $1`, [c.musicaDeB]));
    expect(apagados.rowCount).toBe(0);
  });

  it('a igreja A não consegue alterar o catálogo público', async () => {
    const alterados = await como(c.igrejaA, c.usuarioA, () =>
      app.query(`update musicas set titulo = 'mudado' where id = $1`, [c.musicaPublica]));
    expect(alterados.rowCount).toBe(0);
  });

  it('a igreja A não vê os dados pessoais de quem é só da B', async () => {
    const vistos = await como(c.igrejaA, c.usuarioA, () =>
      ids(`select id from usuarios where id = any($1)`, [[c.usuarioA, c.usuarioB]]));
    expect(vistos).toEqual([c.usuarioA]);
  });

  it('o contexto não passa de uma transação para a outra', async () => {
    await como(c.igrejaA, c.usuarioA, async () => undefined);
    const vistos = await ids(`select id from cultos where id = any($1)`, [[c.cultoA, c.cultoB]]);
    expect(vistos).toEqual([]);
  });

  it('a auditoria não pode ser alterada pelo usuário da API', async () => {
    await expect(como(c.igrejaA, c.usuarioA, () => app.query(`update auditoria set acao = 'x'`)))
      .rejects.toThrow(/permission denied/);
  });
});
