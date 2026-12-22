import { randomUUID } from 'node:crypto';
import { ListaTreinosFeitos } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

describe.skipIf(!temBanco)('histórico dos treinos', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string, musico: string, outro: string, igreja: string, musica: string;
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const url = (m = musica) => `/igrejas/${igreja}/musicas/${m}/treinos`;
  const treino = { instrumento: 'baixo', inteira: false, nota: 60, bpm: 72 };

  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    [lider, musico, outro] = [await logar(app, enviador, `hl-${rodada}@exemplo.com`), await logar(app, enviador, `hm-${rodada}@exemplo.com`), await logar(app, enviador, `ho-${rodada}@exemplo.com`)];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Histórico ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    musica = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Canção H', origemDeclarada: 'teste' })).json().id;
  });
  afterAll(async () => { await fechar?.(); });

  it('guarda cada treino e devolve do mais novo para o mais antigo', async () => {
    expect((await pedir(musico, 'POST', url(), treino)).statusCode).toBe(201);
    const partes = [{ nome: 'Verso', nota: 90 }, { nome: 'Ponte', nota: null }];
    await pedir(musico, 'POST', url(), { ...treino, inteira: true, nota: 85, partes });
    const { itens } = ListaTreinosFeitos.parse((await pedir(musico, 'GET', url())).json());
    expect(itens.map((i) => i.nota)).toEqual([85, 60]);
    expect(itens[0]).toMatchObject({ instrumento: 'baixo', inteira: true, bpm: 72, partes });
    expect(itens[1]!.partes).toEqual([]);
  });

  it('ninguém vê o treino do outro, nem a liderança', async () => {
    expect((await pedir(lider, 'GET', url())).json()).toEqual({ itens: [] });
  });

  it('recusa nota inválida, música que não existe e quem não é da igreja', async () => {
    expect((await pedir(musico, 'POST', url(), { ...treino, nota: 101 })).statusCode).toBe(400);
    expect((await pedir(musico, 'POST', url(randomUUID()), treino)).statusCode).toBe(404);
    expect((await pedir(outro, 'POST', url(), treino)).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', url())).statusCode).toBe(404);
  });
});
