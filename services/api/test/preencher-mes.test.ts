import { randomUUID } from 'node:crypto';
import type { Culto } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('preencher as vagas do mês pelo rodízio', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let igreja: string; let ministerio: string; let mes: string;
  const cultosIds: string[] = [];

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `pm-${n}-${rodada}@exemplo.com`);
    lider = await conta('lider'); ana = await conta('ana');
    const [bia, caio] = [await conta('bia'), await conta('caio')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Mês ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    ministerio = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, {
      nome: 'Banda da noite', vagas: [{ instrumento: 'baixo', quantidade: 1 }, { instrumento: 'voz', quantidade: 1 }],
    })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}/membros`, { membros: [
      { membroId: await membro(ana), instrumentos: ['baixo'] }, { membroId: await membro(bia), instrumentos: ['baixo', 'voz'] },
      { membroId: await membro(caio), instrumentos: ['voz'] },
    ] });
    const hoje = new Date();
    const alvo = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + 2, 1));
    mes = `${alvo.getUTCFullYear()}-${String(alvo.getUTCMonth() + 1).padStart(2, '0')}`;
    for (const d of [10, 17]) {
      const data = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth(), d, 22)).toISOString();
      cultosIds.push((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data, ministerioId: ministerio })).json().id);
    }
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança; preenche cada encontro em rascunho, revezando; de novo não faz nada', async () => {
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/escala-do-mes/preencher`, { mes })).statusCode).toBe(403);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/escala-do-mes/preencher`, { mes, ministerioId: ministerio });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ encontros: 2, escalados: 4, vagasSemGente: 0, cultoIds: cultosIds, semGente: [], fixosFora: [], abaixoDoMinimo: [] });
    const lista = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos?ministerioId=${ministerio}`)).json().itens as Culto[];
    const [c1, c2] = cultosIds.map((id) => lista.find((c) => c.id === id)!);
    for (const c of [c1!, c2!]) {
      expect(c.escala.map((e) => e.funcao).sort()).toEqual(['Baixo', 'Voz']);
      expect(c.escala.every((e) => e.rascunho)).toBe(true);
    }
    // Quem tocou no primeiro não repete no segundo, se há outra pessoa.
    const nomes = (c: Culto) => c.escala.map((e) => e.membroId).sort().join();
    expect(nomes(c1!)).not.toBe(nomes(c2!));
    const daAna = ((await pedir(ana, 'GET', `/igrejas/${igreja}/cultos?ministerioId=${ministerio}`)).json().itens as Culto[]).find((c) => c.id === c1!.id)!;
    expect(daAna.escala).toEqual([]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/escala-do-mes/preencher`, { mes })).json()).toMatchObject({ escalados: 0, encontros: 0 });
  });

  it('diz onde ficou faltando gente', async () => {
    const hoje = new Date();
    const alvo = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + 3, 1));
    const mes3 = `${alvo.getUTCFullYear()}-${String(alvo.getUTCMonth() + 1).padStart(2, '0')}`;
    const data = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth(), 5, 22)).toISOString();
    const c = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data, ministerioId: ministerio })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}`, { nome: 'Banda da noite', vagas: [{ instrumento: 'baixo', quantidade: 1 }, { instrumento: 'voz', quantidade: 1 }, { instrumento: 'bateria', quantidade: 1 }] });
    // Davi toca bateria, mas não está no ministério: aparece como opção de fora.
    const davi = await logar(app, enviador, `pm-davi-${rodada}@exemplo.com`);
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(davi, 'POST', '/convites/aceitar', { codigo });
    await pedir(davi, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: ['bateria'] });
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/escala-do-mes/preencher`, { mes: mes3 })).json();
    expect(r.semGente).toMatchObject([{ cultoId: c, data: new Date(data).toISOString(), funcoes: ['Bateria'], deFora: [{ funcao: 'Bateria' }] }]);
    expect(r.semGente[0].deFora).toHaveLength(1);
  });
});
