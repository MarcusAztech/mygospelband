import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('repetir um encontro em outra data', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  let lider: string; let ana: string; let bia: string; let fora: string;
  let igreja: string; let culto: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `dp-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Duplicar ${rodada}` })).json().id;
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
    // Bia não pode na data nova: fica de fora da escala copiada.
    await pedir(bia, 'POST', `/igrejas/${igreja}/indisponibilidades`, { inicio: dia(8.9), fim: dia(9.1) });
  });
  afterAll(async () => { await fechar?.(); });

  it('copia dados, escala, repertório, roteiro e tarefas (sem "feita")', async () => {
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/duplicar`, { data: dia(9) });
    expect(r.statusCode).toBe(201);
    const d = r.json();
    expect(d.culto).toMatchObject({ tipo: 'evento', titulo: 'Vigília', local: 'Templo', chegadaMin: 60, observacao: 'Roupa branca' });
    expect(d.culto.id).not.toBe(culto);
    expect(d.escalados).toBe(1);
    expect(d.pulados).toEqual([expect.objectContaining({ funcao: 'Voz', motivo: 'indisponivel' })]);
    expect(d.copiado).toEqual({ musicas: 1, momentos: 2, tarefas: 1 });
    expect(d.culto.repertorio[0].tom).toBe('A');
    const tarefas = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${d.culto.id}/tarefas`)).json().itens;
    expect(tarefas.map((x: { texto: string; feita: boolean }) => [x.texto, x.feita])).toEqual([['Levar velas', false]]);
    const roteiro = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${d.culto.id}/roteiro`)).json().momentos;
    expect(roteiro.map((x: { titulo: string }) => x.titulo)).toEqual(['Abertura', 'Palavra']);
  });

  it('pode levar só os dados', async () => {
    const d = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/duplicar`, { data: dia(16), escala: false, repertorio: false, roteiro: false, tarefas: false })).json();
    expect(d.escalados).toBe(0);
    expect(d.culto.escala).toEqual([]);
    expect(d.culto.repertorio).toEqual([]);
    expect(d.copiado).toEqual({ musicas: 0, momentos: 0, tarefas: 0 });
  });

  it('marca o ensaio do encontro: tipo ensaio, nome próprio, escala e repertório', async () => {
    const d = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/duplicar`, { data: dia(1), tipo: 'ensaio', roteiro: false, tarefas: false })).json();
    expect(d.culto.tipo).toBe('ensaio');
    expect(d.culto.titulo).toMatch(/^Ensaio para Vigília \(\d{2}\/\d{2}\)$/);
    expect(d.escalados).toBe(2);
    expect(d.copiado.musicas).toBe(1);
    const outro = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/duplicar`, { data: dia(1), tipo: 'ensaio', titulo: 'Ensaio geral', escala: false })).json();
    expect(outro.culto.titulo).toBe('Ensaio geral');
  });

  it('nome do ensaio sem título no encontro', async () => {
    const { tituloDoEnsaio } = await import('../src/rotas/duplicar.js');
    expect(tituloDoEnsaio({ tipo: 'culto', titulo: null, data: new Date('2026-12-28T22:00:00Z') })).toBe('Ensaio para o culto de 28/12');
  });

  it('só liderança, só na própria igreja', async () => {
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/duplicar`, { data: dia(20) })).statusCode).toBe(403);
    expect((await pedir(fora, 'POST', `/igrejas/${igreja}/cultos/${culto}/duplicar`, { data: dia(20) })).statusCode).toBe(404);
    const outra = (await pedir(fora, 'GET', '/eu')).json().igrejas?.[0]?.id;
    if (outra) expect((await pedir(fora, 'POST', `/igrejas/${outra}/cultos/${culto}/duplicar`, { data: dia(20) })).statusCode).toBe(404);
  });
});
