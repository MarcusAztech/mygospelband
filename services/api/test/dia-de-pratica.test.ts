import { randomUUID } from 'node:crypto';
import { DiaDePratica } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

describe.skipIf(!temBanco)('dia de prática', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string, musico: string, igreja: string, musica: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  // Meio-dia em Brasília, dois dias atrás; cada prática um minuto depois da outra.
  const dia = new Date(Date.now() - 2 * 86_400_000 - 3 * 3_600_000).toISOString().slice(0, 10);
  const envio = (minuto: number) => ({ envioId: randomUUID(), feitoEm: `${dia}T15:0${minuto}:00.000Z` });
  const ver = async (token: string, d = dia) => DiaDePratica.parse((await pedir(token, 'GET', `/praticas/dia?dia=${d}`)).json());

  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    [lider, musico] = [await logar(app, enviador, `dl-${rodada}@exemplo.com`), await logar(app, enviador, `dm-${rodada}@exemplo.com`)];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Dia ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    musica = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Canção D', origemDeclarada: 'teste' })).json().id;
    await pedir(musico, 'POST', `/igrejas/${igreja}/musicas/${musica}/treinos`, { instrumento: 'baixo', inteira: true, nota: 85, bpm: 72, ...envio(2) });
    await pedir(musico, 'POST', '/aulas/baixo-1-1/resultado', { nota: 90, ...envio(1) });
    await pedir(musico, 'POST', '/praticas-livres', { tipo: 'pulso', nivel: 3, nota: 70, ...envio(3) });
    await pedir(musico, 'POST', '/praticas-livres', { tipo: 'escalas', nota: 60, ...envio(4) });
  });
  afterAll(async () => { await fechar?.(); });

  it('mostra a aula, a música e os treinos rápidos na ordem em que foram feitos', async () => {
    const { itens } = await ver(musico);
    expect(itens).toEqual([
      { tipo: 'aula', aulaId: 'baixo-1-1', titulo: expect.any(String), instrumento: 'baixo', nota: 90, minutos: expect.any(Number) },
      { tipo: 'musica', titulo: 'Canção D', inteira: true, instrumento: 'baixo', nota: 85, minutos: expect.any(Number) },
      { tipo: 'rapido', treino: 'pulso', nivel: 3, nota: 70, minutos: 1 },
      { tipo: 'rapido', treino: 'escalas', nivel: null, nota: 60, minutos: 2 },
    ]);
  });

  it('só a própria pessoa vê, e outro dia vem vazio', async () => {
    expect((await ver(lider)).itens).toEqual([]);
    expect(await ver(musico, '2025-01-01')).toEqual({ dia: '2025-01-01', itens: [] });
    expect((await app.inject({ url: `/v1/praticas/dia?dia=${dia}` })).statusCode).toBe(401);
  });

  it('dia que não existe é recusado', async () => {
    for (const d of ['2026-02-30', 'ontem', '']) expect((await pedir(musico, 'GET', `/praticas/dia?dia=${d}`)).statusCode).toBe(400);
  });

  it('quem saiu da igreja continua vendo a prática, sem o nome da música', async () => {
    const { itens: membros } = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json() as { itens: { id: string; papel: string }[] };
    const membro = membros.find((x) => x.papel === 'musico')!.id;
    expect((await pedir(musico, 'DELETE', `/igrejas/${igreja}/membros/${membro}`)).statusCode).toBeLessThan(300);
    expect((await ver(musico)).itens[1]).toMatchObject({ tipo: 'musica', titulo: null, nota: 85 });
  });
});
