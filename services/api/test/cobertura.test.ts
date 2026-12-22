import { coberturaDoMinisterio } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const u = () => randomUUID();

describe('coberturaDoMinisterio', () => {
  const [ana, bia, caio, davi] = [u(), u(), u(), u()];
  const membros = [
    { membroId: ana, nome: 'Ana Souza', avatar: null, instrumentos: ['baixo', 'voz'] },
    { membroId: bia, nome: 'Bia Lima', avatar: null, instrumentos: ['voz'] },
    { membroId: caio, nome: 'Caio', avatar: null, instrumentos: ['voz'] },
    { membroId: davi, nome: 'Davi', avatar: null, instrumentos: [] },
  ];

  it('marca sem ninguém, curta e ok, com o risco primeiro', () => {
    const f = coberturaDoMinisterio({
      vagas: [{ instrumento: 'voz', quantidade: 2 }, { instrumento: 'baixo', quantidade: 1 }, { instrumento: 'bateria', quantidade: 1 }],
      membros, escalas: [{ membroId: ana, funcao: 'Baixo', aprendiz: false }, { membroId: ana, funcao: 'Baixo', aprendiz: false }],
    });
    expect(f.map((x) => [x.funcao, x.risco])).toEqual([['Bateria', 'sem_ninguem'], ['Baixo', 'curta'], ['Voz', 'ok']]);
    expect(f[1]).toMatchObject({ pessoas: [{ membroId: ana, vezes: 2 }] });
    expect(f[1]!.frase).toBe('Só Ana toca baixo: se faltar, a vaga fica aberta. Que tal escalar alguém como aprendiz junto?');
    expect(f[2]!.frase).toBeNull();
  });

  it('quem acompanhou como aprendiz aparece e muda a frase', () => {
    const f = coberturaDoMinisterio({
      vagas: [{ instrumento: 'baixo', quantidade: 1 }], membros,
      escalas: [{ membroId: davi, funcao: 'Baixo', aprendiz: true }, { membroId: ana, funcao: 'Baixo', aprendiz: false }],
    });
    expect(f[0]).toMatchObject({ risco: 'curta', aprendizes: [{ membroId: davi, vezes: 1 }] });
    expect(f[0]!.frase).toContain('Davi está aprendendo');
    expect(f[0]!.pessoas[0]!.vezes).toBe(1);
  });

  it('sem reserva, sugere quem da igreja toca o instrumento e está fora do ministério', () => {
    const rui = u();
    const f = coberturaDoMinisterio({
      vagas: [{ instrumento: 'bateria', quantidade: 1 }, { instrumento: 'voz', quantidade: 1 }], membros,
      daIgreja: [{ membroId: rui, nome: 'Rui Alves', avatar: null, instrumentos: ['bateria', 'voz'] }], escalas: [],
    });
    expect(f[0]).toMatchObject({ funcao: 'Bateria', risco: 'sem_ninguem', naIgreja: [{ membroId: rui }] });
    expect(f[0]!.frase).toBe('Ninguém do ministério toca bateria. Na igreja, Rui toca: dá para trazer para o ministério.');
    expect(f[1]).toMatchObject({ funcao: 'Voz', risco: 'ok', naIgreja: [] });
  });

  it('sem vagas definidas, usa os instrumentos que alguém toca, uma vaga cada', () => {
    const f = coberturaDoMinisterio({ vagas: [], membros, escalas: [] });
    expect(f.map((x) => [x.funcao, x.risco])).toEqual([['Baixo', 'curta'], ['Voz', 'ok']]);
  });
});

describe.skipIf(!temBanco)('GET /ministerios/:id/cobertura', () => {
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

  it('liderança vê quem cobre; membro não', async () => {
    const conta = (n: string) => logar(app, enviador, `cob-${n}-${rodada}@exemplo.com`);
    const [lider, ana] = [await conta('lider'), await conta('ana')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Cobertura ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idAna = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    const mAna = membros.find((m) => m.usuarioId === idAna)!.id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite', vagas: [{ instrumento: 'baixo', quantidade: 1 }, { instrumento: 'bateria', quantidade: 1 }] })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: mAna, instrumentos: ['baixo'] }] });
    const c = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() - 5 * 86_400_000).toISOString(), ministerioId: min })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/escala`, { membroId: mAna, funcao: 'Baixo' });

    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/cobertura`);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ dias: 90, funcoes: [
      { funcao: 'Bateria', risco: 'sem_ninguem', pessoas: [] },
      { funcao: 'Baixo', risco: 'curta', pessoas: [{ membroId: mAna, vezes: 1 }] },
    ] });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/ministerios/${min}/cobertura`)).statusCode).toBe(403);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${randomUUID()}/cobertura`)).statusCode).toBe(404);
  });

  it('quem estava aprendendo passa a cobrir com um toque, sem mexer nos outros', async () => {
    const conta = (n: string) => logar(app, enviador, `cob2-${n}-${rodada}@exemplo.com`);
    const [lider, ana, davi] = [await conta('lider'), await conta('ana'), await conta('davi')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Cobertura 2 ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, davi]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const [mAna, mDavi] = [await membro(ana), await membro(davi)];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite', vagas: [{ instrumento: 'baixo', quantidade: 1 }] })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: mAna, instrumentos: ['baixo'] }, { membroId: mDavi, instrumentos: ['voz'] }] });
    const c = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() - 5 * 86_400_000).toISOString(), ministerioId: min })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/escala`, { membroId: mDavi, funcao: 'Baixo', aprendiz: true });
    const antes = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/cobertura`)).json();
    expect(antes.funcoes[0]).toMatchObject({ risco: 'curta', aprendizes: [{ membroId: mDavi }] });

    const url = `/igrejas/${igreja}/ministerios/${min}/membros/${mDavi}/instrumentos`;
    expect((await pedir(davi, 'POST', url, { instrumento: 'baixo' })).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', url, { instrumento: 'baixo' })).statusCode).toBe(200);
    expect((await pedir(lider, 'POST', url, { instrumento: 'baixo' })).statusCode).toBe(200);
    const depois = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/cobertura`)).json();
    expect(depois.funcoes[0]).toMatchObject({ risco: 'ok', aprendizes: [] });
    expect(depois.funcoes[0].pessoas.map((p: { membroId: string }) => p.membroId).sort()).toEqual([mAna, mDavi].sort());
    const m = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens.find((x: { id: string }) => x.id === min);
    const dDavi = m.membros.find((x: { membroId: string }) => x.membroId === mDavi);
    expect(dDavi.instrumentos).toEqual(['voz', 'baixo']);
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json();
    expect(JSON.stringify(hist)).toContain('marcou baixo para');
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min}/membros/${randomUUID()}/instrumentos`, { instrumento: 'baixo' })).statusCode).toBe(404);
  });
});
