import { randomUUID } from 'node:crypto';
import { MesDePratica } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { mesDePratica } from '../src/servicos/mes-de-pratica.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('mês de prática', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let dono: pg.Pool;
  let fechar: () => Promise<void>;
  let banco: ReturnType<typeof criarBanco>['banco'];
  const enviador = new EnviadorMemoria();
  const pessoa = async (quem: string) => {
    const email = `${quem}-mes-${randomUUID().slice(0, 8)}@exemplo.com`;
    const token = await logar(app, enviador, email);
    const { id } = (await dono.query('select id from usuarios where email = $1', [email])).rows[0];
    return { token, id: id as string };
  };
  const praticou = (id: string, dia: string, minutos: number, instrumento: string, aulaId: string | null) =>
    dono.query('insert into praticas (usuario_id, dia, instrumento, aula_id, nota, minutos) values ($1, $2, $3, $4, 80, $5)', [id, dia, instrumento, aulaId, minutos]);
  beforeAll(async () => {
    await prepararCenario();
    const criado = criarBanco(URL_APP!);
    banco = criado.banco;
    dono = new pg.Pool({ connectionString: URL_DONO });
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await criado.pool.end(); await dono.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('soma por dia e por tipo, e compara com o mês anterior até o mesmo dia', async () => {
    const { id } = await pessoa('ana');
    await praticou(id, '2026-11-05', 10, 'baixo', 'baixo-1-1');
    await praticou(id, '2026-11-20', 30, 'baixo', 'baixo-1-2');
    await praticou(id, '2026-12-01', 6, 'baixo', 'baixo-1-1');
    await praticou(id, '2026-12-01', 5, 'baixo', null);
    await praticou(id, '2026-12-10', 3, 'outro', 'pulso-1');
    expect(await mesDePratica(banco, id, '2026-12', '2026-12-10')).toEqual({
      mes: '2026-12', dias: [{ dia: '2026-12-01', minutos: 11 }, { dia: '2026-12-10', minutos: 3 }],
      minutos: { aulas: 6, musicas: 5, rapidos: 3 }, antes: { dias: 1, minutos: 10 }, primeiroMes: '2026-11',
    });
    // Mês que já acabou se compara com o anterior inteiro.
    expect(await mesDePratica(banco, id, '2026-12', '2027-01-03')).toMatchObject({ antes: { dias: 2, minutos: 40 } });
  });

  it('dia 31 vale como o mês anterior inteiro, e janeiro olha para dezembro', async () => {
    const { id } = await pessoa('bia');
    await praticou(id, '2026-12-31', 7, 'voz', 'voz-1-1');
    expect(await mesDePratica(banco, id, '2027-01', '2027-01-31')).toMatchObject({ dias: [], antes: { dias: 1, minutos: 7 }, primeiroMes: '2026-12' });
  });

  it('pela API: o mês de agora quando não diz qual, só o da própria pessoa, e mês escrito errado é recusado', async () => {
    const [ana, bia] = [await pessoa('ana2'), await pessoa('bia2')];
    await praticou(ana.id, '2026-10-02', 9, 'baixo', 'baixo-1-1');
    const ver = (token: string, url = '') => app.inject({ url: `/v1/praticas/mes${url}`, headers: { authorization: `Bearer ${token}` } });
    expect(MesDePratica.parse((await ver(ana.token, '?mes=2026-10')).json()).dias).toHaveLength(1);
    expect(MesDePratica.parse((await ver(bia.token, '?mes=2026-10')).json())).toMatchObject({ dias: [], primeiroMes: null });
    expect((await ver(ana.token)).json().mes).toBe(new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 7));
    expect((await ver(ana.token, '?mes=2026-13')).statusCode).toBe(400);
    expect((await app.inject({ url: '/v1/praticas/mes' })).statusCode).toBe(401);
  });
});
