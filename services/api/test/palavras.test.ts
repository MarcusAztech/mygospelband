import { randomUUID } from 'node:crypto';
import { RodadaPalavras, type NivelOuvido } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { DICIONARIO, textoSemAPalavra } from '../src/conteudo/dicionario.js';
import { montarRodadaDePalavras } from '../src/conteudo/palavras.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const termo = (id: string) => DICIONARIO.find((t) => t.id === id)!;
type Quem = Parameters<typeof montarRodadaDePalavras>[2];
const ninguem: Quem = { aulasFeitas: [], instrumentos: [] };
const rodadas = (nivel: NivelOuvido, quem = ninguem) => Array.from({ length: 60 }, (_, i) => RodadaPalavras.parse(montarRodadaDePalavras(i * 7919, nivel, quem)));
const perguntas = (nivel: NivelOuvido, quem = ninguem) => rodadas(nivel, quem).flatMap((r) => r.perguntas);

describe('palavras de músico', () => {
  it('a explicação nunca entrega a palavra, nem outro nome ou forma dela', () => {
    expect(textoSemAPalavra('quinta')).toBe('A ___ nota, contando a de partida: de Dó, é o Sol. Dá firmeza ao acorde sem dizer se ele é maior ou menor.');
    expect(textoSemAPalavra('fundo-musical')).not.toMatch(/\bpad\b/i);
    expect(textoSemAPalavra('afinacao')).not.toMatch(/afina/i);
    // A palavra só sai inteira: "tom" não apaga pedaço de outra.
    expect(textoSemAPalavra('refrao')).toBe(termo('refrao').texto);
    for (const t of DICIONARIO) for (const nome of [t.termo, ...t.outros]) {
      expect([t.id, nome, ` ${textoSemAPalavra(t.id)} `.toLowerCase().split(/[^\p{L}\d#♭/]+/u).join(' ').includes(` ${nome.toLowerCase()} `)]).toEqual([t.id, nome, false]);
    }
  });

  it('a mesma semente dá a mesma rodada, de seis palavras diferentes, com uma só certa', () => {
    expect(montarRodadaDePalavras(42, 2, ninguem)).toEqual(montarRodadaDePalavras(42, 2, ninguem));
    for (const nivel of [1, 2, 3] as const) for (const r of rodadas(nivel)) {
      expect(new Set(r.perguntas.map((p) => p.termoId)).size).toBe(6);
      for (const p of r.perguntas) {
        expect(p.opcoes).toHaveLength(nivel === 1 ? 3 : 4);
        expect(new Set(p.opcoes.map((o) => o.rotulo)).size).toBe(p.opcoes.length);
        expect(p.opcoes[p.certa]!.rotulo).toBe(termo(p.termoId).termo);
        expect(p.explicacao).toBe(`${termo(p.termoId).termo}. ${termo(p.termoId).texto}`);
      }
    }
  });

  it('no fácil as outras são de outro assunto; no normal, do mesmo; no difícil, as parecidas', () => {
    const porNome = (nome: string) => DICIONARIO.find((t) => t.termo === nome)!;
    const erradas = (p: ReturnType<typeof perguntas>[number]) => p.opcoes.filter((_, i) => i !== p.certa).map((o) => porNome(o.rotulo));
    for (const p of perguntas(1)) expect(erradas(p).some((e) => e.tema === termo(p.termoId).tema)).toBe(false);
    for (const p of perguntas(2)) expect(erradas(p).every((e) => e.tema === termo(p.termoId).tema)).toBe(true);
    for (const p of perguntas(3)) {
      const parecidas = termo(p.termoId).veja.slice(0, 3);
      expect(erradas(p).map((e) => e.id)).toEqual(expect.arrayContaining(parecidas));
    }
  });

  it('traz as palavras das aulas feitas, sem ficar só nelas, e nenhuma que o instrumento não usa', () => {
    const quem: Quem = { aulasFeitas: ['bateria-1-1', 'bateria-2-1', 'bateria-3-2'], instrumentos: ['bateria'] };
    const daAula = (id: string) => termo(id).aulas.some((a) => quem.aulasFeitas.includes(a.id));
    expect(DICIONARIO.filter((t) => daAula(t.id)).length).toBeGreaterThan(4);
    for (const r of rodadas(2, quem)) {
      expect(r.perguntas.filter((p) => daAula(p.termoId))).toHaveLength(4);
      // Palavra que só aparece nas aulas dos outros fica para eles; a que não está em aula nenhuma é de todos.
      for (const p of r.perguntas) expect([p.termoId, !termo(p.termoId).aulas.length || termo(p.termoId).aulas.some((a) => a.instrumento === 'bateria')]).toEqual([p.termoId, true]);
    }
  });
});

describe('palavra de um instrumento só', () => {
  const ids = (instrumento: 'voz' | 'guitarra') => perguntas(2, { aulasFeitas: [], instrumentos: [instrumento] }).map((p) => p.termoId);
  it('mesmo sem aula que a use, só é perguntada a quem toca', () => {
    expect(ids('voz')).not.toContain('bend');
    expect(ids('guitarra')).toContain('bend');
  });
});

describe.skipIf(!temBanco)('palavras de músico na API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('pede login, segue o nível e as aulas da pessoa e guarda a prática', async () => {
    expect((await app.inject({ url: '/v1/palavras/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `palavras-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const ver = async (q = '') => RodadaPalavras.parse((await app.inject({ url: `/v1/palavras/rodada${q}`, headers })).json());
    expect((await ver()).nivel).toBe(1);
    expect((await ver('?nivel=3')).nivel).toBe(3);

    const daPestana = (r: RodadaPalavras) => r.perguntas.filter((p) => termo(p.termoId).aulas.some((a) => a.id === 'violao-3-1')).length;
    expect((await app.inject({ method: 'POST', url: '/v1/aulas/violao-3-1/resultado', headers, payload: { nota: 95 } })).statusCode).toBe(200);
    const palavrasDaAula = DICIONARIO.filter((t) => t.aulas.some((a) => a.id === 'violao-3-1')).length;
    expect(palavrasDaAula).toBeGreaterThan(0);
    for (const semente of [1, 2, 3]) expect(daPestana(await ver(`?semente=${semente}`))).toBeGreaterThanOrEqual(Math.min(4, palavrasDaAula));

    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'palavras', nota, nivel: 1 } })).json()).toEqual({ nota, minutos: 2 });
    }
    expect((await ver()).nivel).toBe(2);
  });
});
