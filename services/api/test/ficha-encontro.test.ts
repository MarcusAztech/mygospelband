import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('ficha do encontro', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  let lider: string; let ana: string; let bia: string; let fora: string;
  let igreja: string; let culto: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `fi-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Ficha ${rodada}` })).json().id;
    await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` });
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(2), local: 'Templo', tipo: 'evento', titulo: 'Vigília', chegadaMin: 60, observacao: 'Roupa branca' })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: await membro(ana), funcao: 'Violão' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: await membro(bia), funcao: 'Voz' });
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Canção', origemDeclarada: 'Composição', versao: { nome: 'Ao vivo', tom: 'G' } })).json();
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId: m.id, versaoId: m.versoes[0].id, tom: 'A' }] });
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/roteiro`, { momentos: [{ posicao: 0, titulo: 'Abertura' }, { posicao: 1, titulo: 'Palavra' }] });
    const t = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/tarefas`, { texto: 'Levar velas' })).json();
    await pedir(lider, 'PUT', `/igrejas/${igreja}/tarefas/${t.id}/feita`, { feita: true });
  });
  afterAll(async () => { await fechar?.(); });

  it('junta equipe, músicas com tom, roteiro com horário e tarefas', async () => {
    const r = await pedir(ana, 'GET', `/igrejas/${igreja}/cultos/${culto}/ficha`);
    expect(r.statusCode).toBe(200);
    const f = r.json();
    expect(f.encontro).toMatchObject({ tipo: 'evento', titulo: 'Vigília', local: 'Templo', chegadaMin: 60, observacao: 'Roupa branca', ministerio: null });
    expect(f.equipe).toEqual(expect.arrayContaining([{ funcao: 'Violão', pessoas: [expect.any(String)] }]));
    expect(f.musicas).toEqual([expect.objectContaining({ numero: 1, titulo: 'Canção', tom: 'A' })]);
    expect(f.roteiro.map((i: { titulo: string }) => i.titulo)).toEqual(['Abertura', 'Canção', 'Palavra']);
    expect(f.roteiro[1].detalhe).toBe('Tom A · 5 min (estimado)');
    expect(f.tarefas).toEqual([{ texto: 'Levar velas', responsavel: null, feita: true }]);
  });

  it('em HTML sai pronta para imprimir e escapa o texto', async () => {
    await pedir(lider, 'PATCH', `/igrejas/${igreja}/cultos/${culto}`, { observacao: 'Traga <b>velas</b>' });
    const r = await pedir(ana, 'GET', `/igrejas/${igreja}/cultos/${culto}/ficha?formato=html`);
    expect(r.headers['content-type']).toContain('text/html');
    expect(r.body).toContain('Evento: Vigília');
    expect(r.body).toContain('Traga &lt;b&gt;velas&lt;/b&gt;');
    expect(r.body).toContain('☑ Levar velas');
  });

  it('quem é de fora não vê', async () => {
    expect((await pedir(fora, 'GET', `/igrejas/${igreja}/cultos/${culto}/ficha`)).statusCode).toBe(404);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/cultos/${randomUUID()}/ficha`)).statusCode).toBe(404);
  });
});
