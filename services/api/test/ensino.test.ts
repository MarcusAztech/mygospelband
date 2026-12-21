import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { nivelSugerido, TRILHAS } from '../src/conteudo/trilhas.js';
import { Aula } from '@mgb/contratos';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('conteúdo das trilhas', () => {
  it('toda aula listada existe, valida no contrato e tem id único', async () => {
    const { buscarAula } = await import('../src/conteudo/trilhas.js');
    const ids = TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => a.id)));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(() => Aula.parse(buscarAula(id))).not.toThrow();
    for (const t of TRILHAS) for (const m of t.modulos) expect(m.aulas.length).toBeGreaterThan(0);
  });

  it('nivelamento sugere 1 para quem nunca tocou e 3 para quem já toca no culto', () => {
    expect(nivelSugerido({ experiencia: 'nunca', leCifra: true, tocaNoCulto: true })).toBe(1);
    expect(nivelSugerido({ experiencia: 'menos_de_1_ano', leCifra: false, tocaNoCulto: false })).toBe(1);
    expect(nivelSugerido({ experiencia: 'menos_de_1_ano', leCifra: true, tocaNoCulto: false })).toBe(2);
    expect(nivelSugerido({ experiencia: 'mais_de_3_anos', leCifra: true, tocaNoCulto: true })).toBe(3);
  });
});

describe.skipIf(!temBanco)('ensino pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });
  let ana: string;
  let bruno: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    ana = await logar(app, enviador, `ana-ensino-${rodada}@exemplo.com`);
    bruno = await logar(app, enviador, `bruno-ensino-${rodada}@exemplo.com`);
  });
  afterAll(async () => fechar?.());

  it('trilhas e aulas abrem sem login', async () => {
    const trilhas = await app.inject({ url: '/v1/trilhas' });
    expect(trilhas.statusCode).toBe(200);
    expect(trilhas.json().itens.map((t: { id: string }) => t.id)).toEqual(['teclado', 'voz']);
    const aula = await app.inject({ url: '/v1/aulas/teclado-1-1' });
    expect(aula.json().exercicios[0].notas).toEqual([60]);
    expect((await app.inject({ url: '/v1/aulas/teclado-9-9' })).statusCode).toBe(404);
  });

  it('progresso pede login', async () => {
    expect((await app.inject({ url: '/v1/progresso' })).statusCode).toBe(401);
  });

  it('guarda a melhor nota e conclui com 70 ou mais, sem desconcluir', async () => {
    const enviar = (nota: number) => app.inject({ method: 'POST', url: '/v1/aulas/teclado-1-1/resultado', headers: auth(ana), payload: { nota } });
    expect((await enviar(50)).json()).toMatchObject({ melhorNota: 50, concluida: false, tentativas: 1 });
    expect((await enviar(85)).json()).toMatchObject({ melhorNota: 85, concluida: true, tentativas: 2 });
    expect((await enviar(40)).json()).toMatchObject({ melhorNota: 85, concluida: true, tentativas: 3 });
    expect((await app.inject({ method: 'POST', url: '/v1/aulas/nada-1-1/resultado', headers: auth(ana), payload: { nota: 90 } })).statusCode).toBe(404);
  });

  it('cada pessoa só vê o próprio progresso', async () => {
    const deAna = (await app.inject({ url: '/v1/progresso', headers: auth(ana) })).json();
    expect(deAna.aulas.map((a: { aulaId: string }) => a.aulaId)).toEqual(['teclado-1-1']);
    const deBruno = (await app.inject({ url: '/v1/progresso', headers: auth(bruno) })).json();
    expect(deBruno.aulas).toEqual([]);
  });

  it('nivelamento grava o nível no perfil e aponta o módulo de entrada', async () => {
    const r = await app.inject({ method: 'POST', url: '/v1/nivelamentos', headers: auth(bruno),
      payload: { instrumento: 'teclado', experiencia: '1_a_3_anos', leCifra: true, tocaNoCulto: false } });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toEqual({ instrumento: 'teclado', nivel: 2, moduloInicial: 'teclado-2' });
    // A voz só tem um módulo na F1: o nível fica limitado a ele.
    const voz = await app.inject({ method: 'POST', url: '/v1/nivelamentos', headers: auth(bruno),
      payload: { instrumento: 'voz', experiencia: 'mais_de_3_anos', leCifra: true, tocaNoCulto: true } });
    expect(voz.json()).toEqual({ instrumento: 'voz', nivel: 1, moduloInicial: 'voz-1' });
    const p = (await app.inject({ url: '/v1/progresso', headers: auth(bruno) })).json();
    expect(p.niveis).toEqual(expect.arrayContaining([{ instrumento: 'teclado', nivel: 2 }, { instrumento: 'voz', nivel: 1 }]));
  });
});
