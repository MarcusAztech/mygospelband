import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('vamos juntos', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('a pessoa marca com quem vai junto e a sugestão da escala aproxima', async () => {
    const conta = (n: string) => logar(app, enviador, `vj-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia, caio, outra] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio'), await conta('outra')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Juntos ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const outraIgreja = (await pedir(outra, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mAna, mBia, mCaio] = [await membro(ana), await membro(bia), await membro(caio)];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite', vagas: [{ instrumento: 'voz', quantidade: 1 }, { instrumento: 'violao', quantidade: 1 }] })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: mAna, instrumentos: ['voz'] }, { membroId: mBia, instrumentos: ['violao'] }, { membroId: mCaio, instrumentos: ['violao'] },
    ] });
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86_400_000).toISOString(), ministerioId: min })).json().id;
    const violao = async () => (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/sugestao`)).json().sugestoes
      .find((s: { funcao: string }) => s.funcao === 'Violão') as { membroId: string; motivo: string };
    const antes = await violao();
    const par = antes.membroId === mBia ? mCaio : mBia;

    // Só gente desta igreja; eu mesma não conto.
    const outroMembro = (await pedir(outra, 'GET', `/igrejas/${outraIgreja}/membros`)).json().itens[0].id;
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/junto`, { membroIds: [outroMembro] })).statusCode).toBe(422);
    const r = await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/junto`, { membroIds: [par, mAna] });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ membroIds: [par] });
    const eu = (await pedir(ana, 'GET', '/eu')).json().igrejas.find((i: { id: string }) => i.id === igreja);
    expect(eu.juntoCom).toEqual([par]);

    const ficha = async (m: string) => (await pedir(lider, 'GET', `/igrejas/${igreja}/membros/${m}/ficha`)).json().vaiJuntoCom.map((x: { membroId: string }) => x.membroId);
    expect(await ficha(mAna)).toEqual([par]);
    expect(await ficha(par)).toEqual([mAna]);
    const depois = await violao();
    expect(depois.membroId).toBe(par);
    expect(depois.motivo).toMatch(/^vai junto com /);
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/junto`, { membroIds: [] })).json()).toEqual({ membroIds: [] });
    expect((await violao()).membroId).toBe(antes.membroId);

    // Escala com só um do par: a liderança vê quem ficou de fora; com os dois, some.
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/junto`, { membroIds: [mBia] });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: mAna, funcao: 'Voz' });
    const semJunto = async (m: string) => ((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens
      .find((c: { id: string }) => c.id === culto).escala as { membroId: string; semJunto: string | null }[])
      .find((e) => e.membroId === m)?.semJunto;
    expect(await semJunto(mAna)).toMatch(/^Costuma vir junto com .+, que não está neste encontro$/);
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: mBia, funcao: 'Violão' });
    expect(await semJunto(mAna)).toBeNull();
    expect(await semJunto(mBia)).toBeNull();
  });
});
