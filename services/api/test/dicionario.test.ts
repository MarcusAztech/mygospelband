import { Dicionario } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { DICIONARIO } from '../src/conteudo/dicionario.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const termo = (id: string) => DICIONARIO.find((t) => t.id === id)!;
const aulas = (id: string) => termo(id).aulas.map((a) => a.id);

describe('dicionário do músico', () => {
  it('cada termo tem um id só, um nome só e leva a termos que existem', () => {
    Dicionario.parse({ itens: DICIONARIO });
    const ids = DICIONARIO.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const nomes = DICIONARIO.flatMap((t) => [t.termo, ...t.outros]).map((n) => n.toLowerCase());
    expect(nomes.filter((n, i) => nomes.indexOf(n) !== i)).toEqual([]);
    for (const t of DICIONARIO) for (const v of t.veja) expect(v !== t.id && ids.includes(v), `${t.id} → ${v}`).toBe(true);
  });
  it('a explicação cabe no celular e termina em ponto', () => {
    for (const t of DICIONARIO) {
      expect(t.texto.length, t.id).toBeLessThanOrEqual(280);
      expect(t.texto, t.id).toMatch(/^[A-ZÀ-Ú].*\.$/);
    }
  });
  it('acha as aulas que usam a palavra, no singular e no plural', () => {
    expect(aulas('inversao')).toEqual(expect.arrayContaining(['teclado-2-4', 'teclado-3-2']));
    expect(aulas('terca')).toEqual(expect.arrayContaining(['voz-3-2', 'guitarra-2-1', 'baixo-4-2']));
    expect(aulas('pestana')).toEqual(expect.arrayContaining(['violao-2-4', 'violao-4-1']));
    expect(termo('inversao').aulas[0]).toEqual({ id: 'teclado-2-4', titulo: 'Inversões: a mesma turma, outra ordem', instrumento: 'teclado' });
  });
  it('não confunde a mesma palavra com outro sentido', () => {
    // A caixa do violão não é a da bateria; a ponte da guitarra não é a da música; a corda mais grave não é a caixa de som.
    expect(aulas('caixa').filter((a) => a.startsWith('violao'))).toEqual([]);
    expect(aulas('ponte').filter((a) => a.startsWith('guitarra'))).toEqual([]);
    expect(aulas('casa').every((a) => /^(violao|guitarra|baixo)/.test(a))).toBe(true);
    // "tomar" e "acordar" não são "tom" nem "acorde".
    expect(aulas('acorde')).not.toContain('voz-4-1');
    // "Ao mesmo tempo" não é o tempo do compasso, e "meio tom" não é o tom da música.
    expect(aulas('tempo')).not.toContain('teclado-2-1');
    expect(aulas('tom')).not.toContain('violao-1-3');
    expect(aulas('tempo')).toContain('teclado-3-2');
  });
  it('os exemplos de som dizem a verdade: maior e menor mudam uma nota só, em meio tom', () => {
    const [maior, menor] = termo('maior-e-menor').som!.passos;
    const muda = maior!.filter((n) => !menor!.includes(n));
    expect(muda).toHaveLength(1);
    expect(menor).toContain(muda[0]! - 1);
    expect(termo('oitava').som!.passos[1]![0]! - termo('oitava').som!.passos[0]![0]!).toBe(12);
    expect(termo('quinta').som!.passos[1]![0]! - termo('quinta').som!.passos[0]![0]!).toBe(7);
    // Inversão: as mesmas notas, em outra ordem.
    const classes = (n: number[]) => [...new Set(n.map((x) => x % 12))].sort();
    for (const p of termo('inversao').som!.passos) expect(classes(p)).toEqual(classes(termo('inversao').som!.passos[0]!));
  });
});

describe('palavras do ensaio e das técnicas', () => {
  it('explica o que se ouve no ensaio e nas ferramentas do app', () => {
    const ids = DICIONARIO.map((t) => t.id);
    for (const id of ['partitura', 'clave', 'harmonia', 'acorde-diminuto', 'acorde-com-nona', 'tercina', 'anacruse', 'meio-tempo', 'ligado', 'bend', 'slide', 'nota-fantasma', 'rudimento',
      'pedal-de-sustentacao', 'vibrato', 'apoio', 'timbre', 'tag', 'vamp', 'repertorio', 'passagem-de-som', 'retorno']) expect(ids, id).toContain(id);
  });
  it('os exemplos de som são o que a palavra diz', () => {
    const passos = (id: string) => termo(id).som!.passos;
    const [a, b, c] = passos('acorde-diminuto')[0]!;
    expect([b! - a!, c! - b!]).toEqual([3, 3]);
    // Com nona: o mesmo acorde, mais a nota catorze meios tons acima da fundamental.
    const [comum, comNona] = passos('acorde-com-nona');
    expect(comNona).toEqual([...comum!, comum![0]! + 14]);
  });
  it('a técnica leva às aulas em que a palavra quer dizer isso', () => {
    // "O apoio no 1 e no 4" é do compasso, não da respiração.
    expect(aulas('apoio').every((a) => a.startsWith('voz'))).toBe(true);
    expect(aulas('apoio').length).toBeGreaterThan(0);
  });
});

describe.skipIf(!temBanco)('dicionário na API', () => {
  const { banco, pool } = criarBanco(URL_APP ?? 'postgres://x');
  let app: Awaited<ReturnType<typeof criarApp>>;
  beforeAll(async () => { app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador: new EnviadorMemoria() }); });
  afterAll(async () => { await app.close(); await pool.end(); });
  it('é aberto, como as aulas', async () => {
    const r = await app.inject({ url: '/v1/dicionario' });
    expect(r.statusCode).toBe(200);
    expect(Dicionario.parse(r.json()).itens).toHaveLength(DICIONARIO.length);
  });
});
