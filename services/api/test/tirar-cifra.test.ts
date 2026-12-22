import { randomUUID } from 'node:crypto';
import { RodadaCifra, type NivelOuvido, type TrechoDeCifra } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeCifra } from '../src/conteudo/tirar-cifra.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const NIVEIS = [1, 2, 3] as const;
const DAS_MUSICAS = [{ musica: 'Uma', tom: 'Em' }, { musica: 'Outra', tom: 'Bb' }, { musica: 'Mais uma', tom: 'F#m' }];
const trechos = (nivel: NivelOuvido, musicas: typeof DAS_MUSICAS = []) =>
  Array.from({ length: 100 }, (_, i) => RodadaCifra.parse(montarRodadaDeCifra(musicas, i * 7919, nivel)).trechos).flat();
const escrita = (t: TrechoDeCifra) => t.certos.map((c) => t.opcoes[c]!.nome).join(' ');
const graus = (t: TrechoDeCifra) => t.certos.map((c) => t.opcoes[c]!.grau).join(' ');

describe('tirar a cifra de ouvido', () => {
  it('a mesma semente dá a mesma rodada, sem repetir caminho', () => {
    expect(montarRodadaDeCifra([], 42, 2)).toEqual(montarRodadaDeCifra([], 42, 2));
    for (const nivel of NIVEIS) for (let s = 0; s < 100; s++) {
      const ts = montarRodadaDeCifra([], s, nivel).trechos;
      expect(new Set(ts.map(graus)).size).toBe(ts.length);
    }
  });
  it('fácil tem três acordes para escolher; difícil tem trechos de seis e baixo invertido', () => {
    for (const t of trechos(1)) { expect(t.opcoes).toHaveLength(3); expect(t.certos).toHaveLength(4); }
    for (const t of trechos(2)) { expect(t.opcoes).toHaveLength(5); expect(t.certos).toHaveLength(4); }
    for (const t of trechos(3)) expect(t.certos).toHaveLength(6);
    expect(trechos(3).some((t) => t.certos.some((c) => t.opcoes[c]!.nome.includes('/')))).toBe(true);
    expect([...trechos(1), ...trechos(2)].some((t) => t.opcoes.some((o) => o.nome.includes('/')))).toBe(false);
  });
  it('cada opção soa diferente, o baixo fica embaixo e o acorde nunca se repete em seguida', () => {
    for (const nivel of NIVEIS) for (const t of [...trechos(nivel), ...trechos(nivel, DAS_MUSICAS)]) {
      const som = (i: number) => { const [b, ...n] = t.opcoes[i]!.notas; return `${b! % 12}|${n.map((x) => x % 12).sort((x, y) => x - y)}`; };
      expect(new Set(t.opcoes.map((_, i) => som(i))).size).toBe(t.opcoes.length);
      expect(new Set(t.opcoes.map((o) => o.nome)).size).toBe(t.opcoes.length);
      for (const { notas: [baixo, ...resto] } of t.opcoes) expect(baixo).toBeLessThan(Math.min(...resto));
      for (const [i, c] of t.certos.entries()) { expect(t.opcoes[c]).toBeDefined(); if (i) expect(c).not.toBe(t.certos[i - 1]); }
      expect(t.opcoes[0]!.nome).toBe(t.tom);
      expect(new Set(t.certos).size).toBeGreaterThan(2);
    }
  });
  it('escreve no tom das músicas do culto, maior ou menor, e diz de qual veio', () => {
    const de = (tom: string) => trechos(3, DAS_MUSICAS).filter((t) => t.tom === tom);
    expect(de('Em')[0]!.contexto).toBe('No tom de Em, o de "Uma".');
    expect(new Set(de('Em').flatMap((t) => t.opcoes.map((o) => o.nome)))).toEqual(new Set(['Em', 'G', 'Am', 'Bm', 'B', 'C', 'D']));
    expect(new Set(de('Bb').flatMap((t) => t.opcoes.map((o) => o.nome)))).toEqual(new Set(['Bb', 'Bb/D', 'Cm', 'Dm', 'Eb', 'F', 'F/A', 'Gm']));
    expect(de('Bb').find((t) => escrita(t).includes('F/A'))!.opcoes.find((o) => o.nome === 'F/A')).toMatchObject({ grau: 'V/VII', notas: [45, 57, 60, 65] });
    expect(trechos(1)[0]!.contexto).toMatch(/^No tom de [A-G][#b]?m?\.$/);
    // Tom que não dá para ler não derruba a rodada.
    expect(montarRodadaDeCifra([{ musica: 'X', tom: 'H' }], 1, 1).trechos.length).toBeGreaterThan(0);
  });
});

describe.skipIf(!temBanco)('tirar a cifra na API', () => {
  const enviador = new EnviadorMemoria();
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });
  it('pede login, segue o nível da pessoa e guarda a prática', async () => {
    expect((await app.inject({ url: '/v1/cifra/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `cifra-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const nivel = async (q = '') => RodadaCifra.parse((await app.inject({ url: `/v1/cifra/rodada${q}`, headers })).json()).nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'cifra', nota, nivel: 1 } })).statusCode).toBe(201);
    }
    expect(await nivel()).toBe(2);
  });
});
