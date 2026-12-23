import { comecarAndamento, type ItemRepertorio } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('banda sincronizada', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let membro: string; let musico: string; let outro: string; let igreja: string; let culto: string; let url: string; let deFora: string; let item: ItemRepertorio;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', caminho: string, payload?: object) =>
    app.inject({ method, url: `/v1${caminho}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const plano = (agora = Date.now()) => comecarAndamento(item, 0, agora)!;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    [membro, musico, outro] = await Promise.all(['bl', 'bm', 'bo'].map((n) => logar(app, enviador, `${n}-${rodada}@exemplo.com`))) as [string, string, string];
    igreja = (await pedir(membro, 'POST', '/igrejas', { nome: `Banda ${rodada}` })).json().id;
    const vizinha = (await pedir(outro, 'POST', '/igrejas', { nome: `Vizinha B ${rodada}` })).json().id;
    const { codigo } = (await pedir(membro, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const m = (await pedir(membro, 'POST', `/igrejas/${igreja}/musicas`, {
      titulo: `Canção ${rodada}`, origemDeclarada: 'Composição da igreja',
      versao: { nome: 'Nossa', bpm: 120, compasso: '4/4', mapa: [{ parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 2, compassos: 4 }] },
    })).json();
    culto = (await pedir(membro, 'POST', `/igrejas/${igreja}/cultos`, { data: '2027-01-10T19:00:00-03:00' })).json().id;
    item = (await pedir(membro, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId: m.id, versaoId: m.versoes[0].id }] })).json().repertorio[0];
    url = `/igrejas/${igreja}/cultos/${culto}/banda`;
    deFora = `/igrejas/${vizinha}/cultos/${culto}/banda`;
  });
  afterAll(async () => { await fechar?.(); });

  it('a hora do servidor abre sem login e não fica guardada', async () => {
    const r = await app.inject({ method: 'GET', url: '/v1/hora' });
    expect(Math.abs(r.json().agora - Date.now())).toBeLessThan(1000);
    expect(r.headers['cache-control']).toBe('no-store');
  });

  it('quem espera recebe o plano assim que alguém começa, e sabe quem foi', async () => {
    const parado = (await pedir(musico, 'GET', url)).json();
    expect(parado).toEqual({ versao: '0', andamento: null, por: null });
    const esperando = pedir(musico, 'GET', `${url}?vista=0`).then((r) => r.json());
    await new Promise((r) => setTimeout(r, 100));
    const andamento = plano();
    const mandado = await pedir(membro, 'PUT', url, { andamento });
    expect(mandado.statusCode).toBe(200);
    const visto = await esperando;
    expect(visto).toEqual(mandado.json());
    expect(visto.andamento).toEqual(andamento);
    expect(visto.por.nome).toBeTruthy();
  });

  it('parar não é o mesmo que o servidor não saber', async () => {
    const r = (await pedir(membro, 'PUT', url, { andamento: null })).json();
    expect(r.andamento).toBeNull();
    expect(r.versao).not.toBe('0');
  });

  it('recusa relógio errado e parte que não existe', async () => {
    expect((await pedir(membro, 'PUT', url, { andamento: plano(Date.now() + 120_000) })).json().erro).toBe('relogio');
    expect((await pedir(membro, 'PUT', url, { andamento: { ...plano(), parte: 9 } })).statusCode).toBe(400);
    expect((await pedir(membro, 'PUT', url, { andamento: { ...plano(), bpm: 0 } })).statusCode).toBe(400);
  });

  it('outra igreja não vê nem comanda, e sem login não entra', async () => {
    for (const u of [url, deFora]) {
      expect((await pedir(outro, 'GET', u)).statusCode).toBe(404);
      expect((await pedir(outro, 'PUT', u, { andamento: null })).statusCode).toBe(404);
    }
    expect((await app.inject({ method: 'GET', url: `/v1${url}` })).statusCode).toBe(401);
  });

  it('o recado rápido chega a quem espera, diz de quem é e se repete; só da igreja', async () => {
    const u = url.replace(/banda$/, 'sinal');
    expect((await pedir(musico, 'GET', u)).json()).toEqual({ versao: '0', sinal: null });
    const esperando = pedir(musico, 'GET', `${u}?vista=0`).then((r) => r.json());
    await new Promise((r) => setTimeout(r, 100));
    const mandado = (await pedir(membro, 'PUT', u, { tipo: 'parte', parte: 'Refrão' })).json();
    const visto = await esperando;
    expect(visto.versao).toBe(mandado.versao);
    expect(visto.sinal).toMatchObject({ tipo: 'parte', parte: 'Refrão', por: { nome: expect.any(String) } });
    expect(visto.sinal.haMs).toBeLessThan(1000);
    expect((await pedir(musico, 'PUT', u, { tipo: 'segura' })).json().versao).not.toBe(mandado.versao);
    expect((await pedir(musico, 'PUT', u, { tipo: 'tom', tom: 'F#m' })).json().sinal).toMatchObject({ tipo: 'tom', tom: 'F#m' });
    for (const ruim of [{ tipo: 'parte' }, { tipo: 'segura', parte: 'Refrão' }, { tipo: 'tom' }, { tipo: 'tom', tom: 'H' }, { tipo: 'segura', tom: 'A' }, { tipo: 'qualquer coisa' }]) expect((await pedir(membro, 'PUT', u, ruim)).statusCode).toBe(400);
    for (const fora of [u, deFora.replace(/banda$/, 'sinal')]) {
      expect((await pedir(outro, 'GET', fora)).statusCode).toBe(404);
      expect((await pedir(outro, 'PUT', fora, { tipo: 'segura' })).statusCode).toBe(404);
    }
    // O recado não mexe no andamento da banda.
    expect((await pedir(musico, 'GET', url)).json().andamento).toBeNull();
  });

  it('o MCP mostra em que segundo entra cada parte e onde a banda está', async () => {
    await pedir(membro, 'PUT', url, { andamento: plano(Date.now() - 20_000) });
    const endereco = await app.listen({ port: 0, host: '127.0.0.1' });
    const cliente = new Client({ name: 'teste', version: '1' });
    await cliente.connect(new StreamableHTTPClientTransport(new URL(`${endereco}/mcp`), { requestInit: { headers: { authorization: `Bearer ${musico}` } } }));
    const r = await cliente.callTool({ name: 'guia_do_culto_ver', arguments: { igrejaId: igreja, cultoId: culto } });
    const { dados } = r.structuredContent as { dados: { musicas: { duracaoSegundos: number; falta: string[]; partes: { comecaEmSegundos: number }[] }[]; aoVivo: object } };
    expect(dados.musicas[0]!.partes.map((p) => p.comecaEmSegundos)).toEqual([0, 16, 24]);
    expect(dados.musicas[0]).toMatchObject({ duracaoSegundos: 32, falta: [] });
    expect(dados.aoVivo).toMatchObject({ fase: 'tocando', parte: 'Refrão', segurando: false });
    await cliente.close();
  });
});
