import { randomUUID } from 'node:crypto';
import type { AvisosDeAulas } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('avisar erro numa aula', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let ana: string, bia: string, revisor: string;
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const fila = async () => ((await pedir(revisor, 'GET', '/revisao/aulas')).json() as AvisosDeAulas).itens.filter((i) => i.texto.includes(rodada));

  beforeAll(async () => {
    await prepararCenario();
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
    [ana, bia, revisor] = [await logar(app, enviador, `aa-${rodada}@exemplo.com`), await logar(app, enviador, `ab-${rodada}@exemplo.com`), await logar(app, enviador, `ar-${rodada}@exemplo.com`)];
    await dono.query('insert into revisores (usuario_id) select id from usuarios where email = $1', [`ar-${rodada}@exemplo.com`]);
  });
  afterAll(async () => { await fechar?.(); });

  it('chega ao revisor com a aula e sem dizer de quem é; a resposta volta só para quem avisou', async () => {
    expect((await pedir(ana, 'GET', '/aulas/baixo-1-1/aviso')).json()).toEqual({ aviso: null });
    const texto = `A casa do dedo 2 está trocada ${rodada}`;
    expect((await pedir(ana, 'POST', '/aulas/baixo-1-1/aviso', { texto })).statusCode).toBe(201);
    const [item, ...resto] = await fila();
    expect(resto).toEqual([]);
    expect(item).toEqual({ id: expect.any(String), aulaId: 'baixo-1-1', aula: expect.any(String), trilha: expect.any(String), texto, criadoEm: expect.any(String) });

    expect((await pedir(revisor, 'POST', `/revisao/aulas/${item!.id}`, { resposta: 'Corrigido, obrigado.' })).statusCode).toBe(204);
    expect(await fila()).toEqual([]);
    expect((await pedir(ana, 'GET', '/aulas/baixo-1-1/aviso')).json()).toEqual({ aviso: { texto, resolvido: true, resposta: 'Corrigido, obrigado.' } });
    expect((await pedir(bia, 'GET', '/aulas/baixo-1-1/aviso')).json()).toEqual({ aviso: null });
    expect((await pedir(revisor, 'POST', `/revisao/aulas/${item!.id}`, {})).statusCode).toBe(404);
  });

  it('um aviso aberto por aula; depois de resolvido dá para mandar outro', async () => {
    const mandar = () => pedir(bia, 'POST', '/aulas/voz-1-1/aviso', { texto: `Não entendi a dica ${rodada}` });
    const codigos = (await Promise.all([mandar(), mandar()])).map((r) => r.statusCode).sort();
    expect(codigos).toEqual([201, 409]);
    await pedir(revisor, 'POST', `/revisao/aulas/${(await fila())[0]!.id}`, {});
    expect((await mandar()).statusCode).toBe(201);
    expect((await pedir(bia, 'GET', '/aulas/voz-1-1/aviso')).json().aviso).toMatchObject({ resolvido: false, resposta: null });
  });

  it('quem não é revisor não vê a fila nem resolve; aula inventada e texto vazio não entram', async () => {
    const [item] = await fila();
    expect((await pedir(ana, 'GET', '/revisao/aulas')).statusCode).toBe(403);
    expect((await pedir(ana, 'POST', `/revisao/aulas/${item!.id}`, {})).statusCode).toBe(403);
    expect(await fila()).toHaveLength(1);
    expect((await pedir(ana, 'POST', '/aulas/flauta-1-1/aviso', { texto: 'Está errado' })).statusCode).toBe(404);
    expect((await pedir(ana, 'POST', '/aulas/baixo-1-2/aviso', { texto: '   ' })).statusCode).toBe(400);
  });
});
