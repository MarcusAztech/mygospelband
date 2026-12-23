import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('repertório para o músico convidado', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let musico: string; let igreja: string;
  const culto = async (dias: number) => (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + dias * 864e5).toISOString() })).json().id as string;
  const link = async (id: string, token = lider) => pedir(token, 'GET', `/igrejas/${igreja}/cultos/${id}/link-convidado`);
  const abrir = (url: string) => app.inject({ method: 'GET', url: url.replace(/^https?:\/\/[^/]+/, '') });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `cv-lider-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `cv-musico-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Convida ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
  });
  afterAll(async () => { await fechar?.(); });

  it('abre sem conta só com as músicas, com o texto escapado, e recusa link mexido', async () => {
    const id = await culto(3);
    expect((await link(id)).json()).toEqual({ url: null });
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, {
      titulo: 'Canção <script>alert(1)</script>', origemDeclarada: 'Cantor Cristão nº 15',
      versao: { nome: 'Ao vivo', tom: 'G', bpm: 72, links: ['https://youtu.be/abc?a=1&b="2'], mapa: [{ parte: 'Refrão', vezes: 2, tocam: ['violao', 'voz'] }] },
    })).json();
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${id}/repertorio`, { itens: [{ musicaId: m.id, versaoId: m.versoes[0].id, recado: 'Só <b>voz</b>' }] })).statusCode).toBe(200);
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${id}/escala`, { convidado: { nome: 'Zeferino', contato: '11999998888' }, funcao: 'Baixo' });
    expect((await link(id, musico)).statusCode).toBe(403);
    const { url } = (await link(id)).json();
    const r = await abrir(url);
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('private, no-store');
    expect(r.body).toContain('Canção &lt;script&gt;');
    expect(r.body).not.toContain('<script>');
    expect(r.body).toContain('Só &lt;b&gt;voz');
    expect(r.body).toContain('<p>Cantor Cristão nº 15</p>');
    expect(r.body).toMatch(/class="tom">G<.*Refrão ×2 \(Só voz e violão\).*YouTube<\/a>/s);
    expect(r.body).not.toMatch(/Zeferino|99999/);

    const outro = await culto(4);
    expect((await abrir(url.replace(id, outro))).statusCode).toBe(404);
    expect((await abrir(url.replace(/t=.*/, ''))).statusCode).toBe(404);
    expect((await abrir(`${url}x`)).statusCode).toBe(404);
  });

  it('vence dois dias depois do culto', async () => {
    const m = (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas?limite=1`)).json().itens[0];
    const [ontem, antigo] = [await culto(-1), await culto(-3)];
    for (const id of [ontem, antigo]) await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${id}/repertorio`, { itens: [{ musicaId: m.id }] });
    const { url } = (await link(ontem)).json();
    expect((await abrir(url)).statusCode).toBe(200);
    expect((await link(antigo)).json()).toEqual({ url: null });
  });
});
