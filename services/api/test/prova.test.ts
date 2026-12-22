import { randomUUID } from 'node:crypto';
import { InstrumentoEnsino, nivelDaProva, ProvaNivelamento, proximaProva } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { provasDe } from '../src/conteudo/prova.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const p = (nivel: 1 | 2, nota: number) => ({ nivel, nota });

describe('regra da prova tocada', () => {
  it('começa pelo que a pessoa disse saber e anda um degrau por vez', () => {
    expect([1, 2, 3].map((n) => proximaProva(n, []))).toEqual([1, 1, 2]);
    expect(proximaProva(2, [p(1, 80)])).toBe(2);
    expect(proximaProva(3, [p(2, 40)])).toBe(1);
    expect(proximaProva(3, [p(2, 70)])).toBeNull();
    expect(proximaProva(1, [p(1, 69)])).toBeNull();
    expect(proximaProva(3, [p(2, 40), p(1, 90)])).toBeNull();
  });
  it('o nível vem do que a pessoa tocou, não do que respondeu', () => {
    expect(nivelDaProva(2, [])).toBe(2);
    expect(nivelDaProva(3, [p(2, 40), p(1, 30)])).toBe(1);
    expect(nivelDaProva(3, [p(2, 40), p(1, 90)])).toBe(2);
    expect(nivelDaProva(1, [p(1, 90), p(2, 70)])).toBe(3);
    expect(nivelDaProva(1, [p(1, 90), p(2, 10)])).toBe(2);
    expect(nivelDaProva(3, [p(2, 40)])).toBe(2); // parou no meio: só sabemos que ainda não é 3
  });
});

describe('conteúdo da prova', () => {
  it.each(InstrumentoEnsino.options)('%s tem um exercício por degrau, tirado do módulo daquele nível', (instrumento) => {
    const provas = provasDe(instrumento);
    expect(provas.map((x) => x.nivel)).toEqual([1, 2]);
    for (const x of provas) expect(x.aulaId.startsWith(`${instrumento}-${x.nivel}-`)).toBe(true);
    expect(() => ProvaNivelamento.parse({ instrumento, provas })).not.toThrow();
  });
});

describe.skipIf(!temBanco)('prova pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let token: string;
  const enviador = new EnviadorMemoria();
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    token = await logar(app, enviador, `prova-${randomUUID().slice(0, 8)}@exemplo.com`);
  });
  afterAll(async () => { await fechar?.(); });
  const headers = () => ({ authorization: `Bearer ${token}` });
  const respostas = { instrumento: 'baixo', experiencia: 'mais_de_3_anos', leCifra: true, tocaNoCulto: true };
  const nivelar = (payload: object) => app.inject({ method: 'POST', url: '/v1/nivelamentos', headers: headers(), payload });

  it('entrega os exercícios da prova', async () => {
    const r = await app.inject({ url: '/v1/nivelamentos/prova/baixo' });
    expect(r.statusCode).toBe(200);
    expect(ProvaNivelamento.parse(r.json()).provas).toHaveLength(2);
    expect((await app.inject({ url: '/v1/nivelamentos/prova/gaita' })).statusCode).toBe(400);
  });
  it('a prova corrige o nível das respostas e fica no perfil', async () => {
    expect((await nivelar(respostas)).json().nivel).toBe(3);
    const r = await nivelar({ ...respostas, prova: [p(2, 40), p(1, 90)] });
    expect(r.json()).toEqual({ instrumento: 'baixo', nivel: 2, moduloInicial: 'baixo-2' });
    const progresso = (await app.inject({ url: '/v1/progresso', headers: headers() })).json();
    expect(progresso.niveis).toEqual([{ instrumento: 'baixo', nivel: 2 }]);
  });
  it('recusa degrau repetido ou que não existe', async () => {
    expect((await nivelar({ ...respostas, prova: [p(1, 40), p(1, 90)] })).statusCode).toBe(400);
    expect((await nivelar({ ...respostas, prova: [{ nivel: 3, nota: 90 }] })).statusCode).toBe(400);
  });
});
