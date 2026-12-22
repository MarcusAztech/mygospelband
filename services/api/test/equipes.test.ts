import { randomUUID } from 'node:crypto';
import { mesDe, novoDiaFixo } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('equipes fixas', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let igreja: string; let outraIgreja: string;
  let membroAna: string; let membroBia: string; let culto: string; let equipe: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `eq-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `eq-ana-${rodada}@exemplo.com`);
    bia = await logar(app, enviador, `eq-bia-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Equipes ${rodada}` })).json().id;
    outraIgreja = (await pedir(bia, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const eu = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    const idAna = await eu(ana); const idBia = await eu(bia);
    membroAna = membros.find((m) => m.usuarioId === idAna)!.id;
    membroBia = membros.find((m) => m.usuarioId === idBia)!.id;
    const data = new Date(Date.now() + 4 * 86_400_000);
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: data.toISOString() })).json().id;
    // Bia não pode no dia da semana do culto.
    const semana = new Date(data.getTime() - 3 * 3_600_000).getUTCDay();
    await pedir(bia, 'POST', `/igrejas/${igreja}/indisponibilidades`, novoDiaFixo({ semana, ordem: null }, 'dia'));
  });
  afterAll(async () => { await fechar?.(); });

  it('a liderança cria; membro de outra igreja é recusado; todos veem', async () => {
    const corpo = { nome: 'Equipe A', itens: [{ membroId: membroAna, funcao: 'Voz' }, { membroId: membroAna, funcao: 'Violão' }, { membroId: membroBia, funcao: 'Teclado' }] };
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/equipes`, corpo)).statusCode).toBe(403);
    const bMembro = (await pedir(bia, 'GET', `/igrejas/${outraIgreja}/membros`)).json().itens[0].id;
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/equipes`, { ...corpo, itens: [{ membroId: bMembro, funcao: 'Voz' }] })).statusCode).toBe(422);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/equipes`, corpo);
    expect(r.statusCode).toBe(201);
    equipe = r.json().id;
    expect(r.json().itens).toHaveLength(3);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/equipes`)).json().itens[0].nome).toBe('Equipe A');
  });

  it('escala a equipe de uma vez, pulando quem não pode e quem já está', async () => {
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroAna, funcao: 'Voz' });
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/equipe/${equipe}`);
    expect(r.statusCode).toBe(201);
    expect(r.json().escalados).toBe(1);
    expect(r.json().pulados.map((p: { funcao: string; motivo: string }) => `${p.funcao}:${p.motivo}`).sort())
      .toEqual(['Teclado:indisponivel', 'Voz:ja_escalado']);
    expect(r.json().culto.escala).toHaveLength(2);
  });

  it('a escala do mês sai em planilha e em folha para imprimir, para qualquer membro', async () => {
    const c = (await pedir(ana, 'GET', `/igrejas/${igreja}/cultos`)).json().itens[0];
    const mes = mesDe(new Date(c.data));
    const csv = await pedir(ana, 'GET', `/igrejas/${igreja}/escala-do-mes?mes=${mes}`);
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body).toContain(';Voz;');
    const folha = await pedir(ana, 'GET', `/igrejas/${igreja}/escala-do-mes?mes=${mes}&formato=html`);
    expect(folha.headers['content-type']).toContain('text/html');
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/escala-do-mes?mes=2027-13`)).statusCode).toBe(400);
  });

  it('copia a escala de outro encontro, sem repetir quem já está', async () => {
    const outro = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 11 * 86_400_000).toISOString() })).json().id;
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${outro}/copiar-escala/${culto}`)).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${outro}/copiar-escala/${outro}`)).statusCode).toBe(422);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${outro}/copiar-escala/${culto}`);
    expect(r.statusCode).toBe(201);
    expect(r.json().escalados).toBe(2);
    expect(r.json().culto.escala.map((e: { funcao: string }) => e.funcao).sort()).toEqual(['Violão', 'Voz']);
    const de_novo = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${outro}/copiar-escala/${culto}`)).json();
    expect(de_novo.escalados).toBe(0);
    expect(de_novo.pulados.every((p: { motivo: string }) => p.motivo === 'ja_escalado')).toBe(true);
  });

  it('muda e apaga', async () => {
    const r = await pedir(lider, 'PUT', `/igrejas/${igreja}/equipes/${equipe}`, { nome: 'Equipe B', itens: [{ membroId: membroAna, funcao: 'Baixo' }] });
    expect(r.json()).toMatchObject({ nome: 'Equipe B', itens: [{ funcao: 'Baixo' }] });
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/equipes/${equipe}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/equipes/${equipe}`)).statusCode).toBe(404);
  });
});
