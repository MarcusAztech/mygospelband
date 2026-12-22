import { randomUUID } from 'node:crypto';
import { ehMinistro, minhasMinistracoes, type Culto } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('quem ministra', () => {
  it('reconhece o nome da função', () => {
    for (const f of ['Ministro', 'ministra', 'Líder de louvor', 'Dirigente']) expect(ehMinistro(f)).toBe(true);
    for (const f of ['Voz', 'Teclado', 'Administração']) expect(ehMinistro(f)).toBe(false);
  });

  it('lista só os futuros em que a pessoa ministra e não recusou', () => {
    const item = (usuarioId: string, funcao: string, confirmacao: 'pendente' | 'recusado' = 'pendente') => ({ usuarioId, funcao, confirmacao });
    const culto = (id: string, data: string, escala: object[]) => ({ id, data, tipo: 'culto', titulo: null, local: null, escala, repertorio: [] }) as unknown as Culto;
    const r = minhasMinistracoes([
      culto('00000000-0000-4000-8000-000000000003', '2026-12-27T22:00:00Z', [item('u', 'Ministro')]),
      culto('00000000-0000-4000-8000-000000000002', '2026-12-24T22:00:00Z', [item('u', 'Ministra')]),
      culto('00000000-0000-4000-8000-000000000004', '2026-12-30T22:00:00Z', [item('u', 'Ministro', 'recusado')]),
      culto('00000000-0000-4000-8000-000000000005', '2026-12-31T22:00:00Z', [item('u', 'Voz'), item('x', 'Ministro')]),
      culto('00000000-0000-4000-8000-000000000001', '2026-12-01T22:00:00Z', [item('u', 'Ministro')]),
    ], 'u', new Date('2026-12-22T12:00:00Z'));
    expect(r.map((m) => m.data)).toEqual(['2026-12-24T22:00:00Z', '2026-12-27T22:00:00Z']);
  });
});

describe.skipIf(!temBanco)('quem ministra monta o repertório', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let igreja: string; let culto: string; let outro: string;
  let musica: { id: string; versoes: { id: string }[] };

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    [lider, ana, bia] = [await logar(app, enviador, `mi-lider-${rodada}@exemplo.com`), await logar(app, enviador, `mi-ana-${rodada}@exemplo.com`), await logar(app, enviador, `mi-bia-${rodada}@exemplo.com`)];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Ministro ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86_400_000).toISOString() })).json().id;
    outro = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 6 * 86_400_000).toISOString() })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: await membro(ana), funcao: 'Ministro' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: await membro(bia), funcao: 'Voz' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${outro}/escala`, { membroId: await membro(ana), funcao: 'Voz' });
    musica = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, {
      titulo: 'Canção do Ministro', origemDeclarada: 'Composição', versao: { nome: 'Ao vivo', tom: 'D' },
    })).json();
  });
  afterAll(async () => { await fechar?.(); });

  it('quem ministra salva o repertório e avisa a banda; quem só toca, ou ministra em outro dia, não', async () => {
    const itens = { itens: [{ musicaId: musica.id, versaoId: musica.versoes[0]!.id }] };
    expect((await pedir(bia, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, itens)).statusCode).toBe(403);
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${outro}/repertorio`, itens)).statusCode).toBe(403);
    const r = await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, itens);
    expect(r.statusCode).toBe(200);
    expect(r.json().repertorio.map((i: { titulo: string }) => i.titulo)).toEqual(['Canção do Ministro']);
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/cultos/${culto}/repertorio/avisar`)).statusCode).toBe(403);
    const a = await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/repertorio/avisar`);
    expect(a.statusCode).toBe(200);
    expect(a.json().avisados).toBe(1);
  });

  it('cada um vê os encontros em que ministra', async () => {
    const r = await pedir(ana, 'GET', `/igrejas/${igreja}/minhas-ministracoes`);
    expect(r.statusCode).toBe(200);
    expect(r.json().itens).toEqual([expect.objectContaining({ cultoId: culto, musicas: 1, titulos: ['Canção do Ministro'] })]);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/minhas-ministracoes`)).json().itens).toEqual([]);
  });

  it('quem ministra e depois recusa perde a permissão', async () => {
    const c = (await pedir(ana, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((x: { id: string }) => x.id === culto);
    const minha = c.escala.find((e: { funcao: string }) => e.funcao === 'Ministro');
    await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${minha.id}/confirmacao`, { confirmacao: 'recusado' });
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [] })).statusCode).toBe(403);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/minhas-ministracoes`)).json().itens).toEqual([]);
  });
});
