import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('aprendiz no rodízio', () => {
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

  it('vez como aprendiz não conta: quem só acompanhou continua na frente', async () => {
    const conta = (n: string) => logar(app, enviador, `ar-${n}-${rodada}@exemplo.com`);
    const [lider, ana, bia] = [await conta('lider'), await conta('ana'), await conta('bia')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Aprendiz ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mAna, mBia] = [await membro(ana), await membro(bia)];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite', vagas: [{ instrumento: 'baixo', quantidade: 1 }] })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: mAna, instrumentos: ['baixo'] }, { membroId: mBia, instrumentos: ['baixo'] },
    ] });
    const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    // Ana acompanhou duas vezes como aprendiz; Bia tocou uma vez de verdade.
    for (const [d, m, aprendiz] of [[-17, mBia, false], [-10, mAna, true], [-3, mAna, true]] as const) {
      const c = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(d), ministerioId: min })).json().id;
      await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/escala`, { membroId: m, funcao: 'Baixo', aprendiz });
    }
    const depois = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(4), ministerioId: min })).json().id;
    const s = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${depois}/sugestao`)).json();
    expect(s.sugestoes).toMatchObject([{ funcao: 'Baixo', membroId: mAna }]);
  });
});
