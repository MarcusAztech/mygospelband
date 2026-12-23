import { randomUUID } from 'node:crypto';
import { Caderno } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('caderno: a anotação de cada um nas aulas', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let dono: pg.Client;
  let ana: string;
  let bia: string;
  const enviador = new EnviadorMemoria();
  const emailAna = `cad-${randomUUID().slice(0, 8)}@exemplo.com`;
  const pedir = (token: string | null, method: 'GET' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}), ...(payload ? { payload } : {}) });
  const anotar = (token: string, aulaId: string, texto: string) => pedir(token, 'PUT', `/aulas/${aulaId}/anotacao`, { texto });
  const caderno = async (token: string) => Caderno.parse((await pedir(token, 'GET', '/caderno')).json()).itens;

  beforeAll(async () => {
    await prepararCenario();
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
    ana = await logar(app, enviador, emailAna);
    bia = await logar(app, enviador, `cad-${randomUUID().slice(0, 8)}@exemplo.com`);
  });
  afterAll(async () => { await fechar?.(); });

  it('guarda, muda e apaga; a última mexida vem primeiro, e só quem escreveu vê', async () => {
    expect((await anotar(ana, 'baixo-1-2', '  Indicador primeiro ')).json()).toEqual({ aulaId: 'baixo-1-2', texto: 'Indicador primeiro' });
    await anotar(ana, 'violao-1-2', 'Corda solta');
    expect(await caderno(ana)).toEqual([
      { aulaId: 'violao-1-2', titulo: 'Cordas soltas', instrumento: 'violao', texto: 'Corda solta' },
      { aulaId: 'baixo-1-2', titulo: 'Dois dedos, som igual', instrumento: 'baixo', texto: 'Indicador primeiro' },
    ]);
    expect(await caderno(bia)).toEqual([]);

    await anotar(bia, 'baixo-1-2', 'da Bia');
    await anotar(ana, 'baixo-1-2', 'Médio também');
    expect((await caderno(ana)).map((i) => i.texto)).toEqual(['Médio também', 'Corda solta']);
    await anotar(ana, 'baixo-1-2', '   ');
    expect((await caderno(ana)).map((i) => i.aulaId)).toEqual(['violao-1-2']);
    expect((await caderno(bia)).map((i) => i.texto)).toEqual(['da Bia']);
  });

  it('aula que não existe é 404, sem entrar é 401, e texto longo demais é 400', async () => {
    expect((await anotar(ana, 'baixo-99-1', 'oi')).statusCode).toBe(404);
    expect((await pedir(null, 'PUT', '/aulas/baixo-1-2/anotacao', { texto: 'oi' })).statusCode).toBe(401);
    expect((await pedir(null, 'GET', '/caderno')).statusCode).toBe(401);
    expect((await anotar(ana, 'baixo-1-2', 'a'.repeat(2001))).statusCode).toBe(400);
  });

  it('aula que saiu do conteúdo não quebra o caderno, e apagar a conta leva as anotações', async () => {
    const [{ id }] = (await dono.query('select id from usuarios where email = $1', [emailAna])).rows;
    await dono.query("insert into anotacoes_aula (usuario_id, aula_id, texto) values ($1, 'sumiu-1-1', 'antiga')", [id]);
    expect((await caderno(ana)).map((i) => i.aulaId)).toEqual(['violao-1-2']);
    await dono.query('delete from usuarios where id = $1', [id]);
    expect((await dono.query('select 1 from anotacoes_aula where usuario_id = $1', [id])).rowCount).toBe(0);
  });
});
