import { randomUUID } from 'node:crypto';
import { RodadaDecorar, type NivelOuvido } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarRodadaDeDecorar, trechosDaMusica } from '../src/conteudo/decorar.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const letra = (conteudo: string) => ({ conteudo, tom: 'G' });
const musica = (id: string, conteudo: string) => ({ id, titulo: `Música ${id}`, tom: 'G', trechos: trechosDaMusica('X', 'G', letra(conteudo))! });
const nomes = (t: RodadaDecorar['trechos'][number]) => t.certos.map((c) => t.opcoes[c]!.nome).join(' ');
const rodada = (nivel: NivelOuvido, semente = 1, musicas = [musica('a', '[Verso]\nG D Em C\n[Refrão]\nC D G')]) => RodadaDecorar.parse(montarRodadaDeDecorar(musicas, semente, nivel));

describe('os trechos de uma música', () => {
  const lidos = (conteudo: string) => trechosDaMusica('X', 'G', letra(conteudo))?.map((t) => [t.parte, t.pedaco, t.pedacos, t.vezes, t.acordes.map((a) => a.nome).join(' ')]);
  it('um por parte, na ordem da cifra', () => {
    expect(lidos('[Verso]\nG D Em C\n[Refrão]\nC D G')).toEqual([['Verso', 1, 1, 1, 'G D Em C'], ['Refrão', 1, 1, 1, 'C D G']]);
  });
  it('sequência repetida aparece uma vez, com quantas vezes toca', () => {
    expect(lidos('[Verso]\nG D Em C\nG D Em C\nG D Em C')).toEqual([['Verso', 1, 1, 3, 'G D Em C']]);
  });
  it('parte igual a outra não volta', () => {
    expect(lidos('[Verso 1]\nG D Em C\n[Verso 2]\nG D Em C\n[Refrão]\nC D G')?.map((t) => t[0])).toEqual(['Verso 1', 'Refrão']);
  });
  it('parte comprida vem em pedaços de até oito', () => {
    expect(lidos('[Verso]\nG D Em C Am D G Bm C')).toEqual([['Verso', 1, 2, 1, 'G D Em C Am'], ['Verso', 2, 2, 1, 'D G Bm C']]);
  });
  it('parte com menos de três acordes não dá treino; sem nenhuma, não há música', () => {
    expect(lidos('[Verso]\nG C G C\n[Refrão]\nC D G')?.map((t) => t[0])).toEqual(['Refrão']);
    expect(lidos('G C')).toBeUndefined();
    expect(trechosDaMusica('X', 'G', { conteudo: null, tom: 'G' })).toBeNull();
  });
});

describe('a rodada de decorar', () => {
  it('é de uma música só, na ordem dela', () => {
    const r = rodada(2);
    expect(r).toMatchObject({ musica: { id: 'a', titulo: 'Música a' }, tom: 'G', musicas: [{ id: 'a', titulo: 'Música a' }] });
    expect(r.trechos.map(nomes)).toEqual(['G D Em C', 'C D G']);
  });
  it('com mais de quatro trechos, sorteia quatro sem trocar a ordem', () => {
    const longa = [musica('a', '[Verso 1]\nG D Em\n[Verso 2]\nC D G\n[Verso 3]\nEm C D\n[Verso 4]\nAm D G\n[Verso 5]\nBm Em C\n[Verso 6]\nG C D')];
    const vistos = new Set<string>();
    for (let s = 0; s < 30; s++) {
      const partes = rodada(2, s * 7919, longa).trechos.map((t) => t.parte!);
      expect(partes).toHaveLength(4);
      expect(partes).toEqual([...partes].sort());
      partes.forEach((p) => vistos.add(p));
    }
    expect(vistos.size).toBe(6);
  });
  it('a pedida ganha; sem pedido, as músicas revezam', () => {
    const duas = [musica('a', 'G D Em C'), musica('b', 'C D G')];
    for (let s = 0; s < 10; s++) expect(rodada(1, s, [duas[0]!, { ...duas[1]!, pedida: true }]).musica!.id).toBe('b');
    expect(new Set(Array.from({ length: 30 }, (_, s) => rodada(1, s * 7919, duas).musica!.id)).size).toBe(2);
  });
  it('fácil deixa um acorde sim, outro não; normal esconde tudo; difícil não mostra antes', () => {
    expect(rodada(1).trechos.map((t) => t.dados)).toEqual([[0, 2], [0, 2]]);
    expect(rodada(1).olharAntes).toBe(true);
    expect(rodada(2)).toMatchObject({ olharAntes: true, trechos: [{ dados: [] }, { dados: [] }] });
    expect(rodada(3)).toMatchObject({ olharAntes: false, trechos: [{ dados: [] }, { dados: [] }] });
  });
  it('as opções não repetem, têm pelo menos quatro e não entregam a ordem', () => {
    for (const t of rodada(2).trechos) {
      const os = t.opcoes.map((o) => o.nome);
      expect(new Set(os).size).toBe(os.length);
      expect(os.length).toBeGreaterThanOrEqual(4);
      expect(os).toEqual([...os].sort());
    }
  });
  it('sem música, usa caminhos comuns e sempre deixa olhar antes', () => {
    const r = rodada(3, 5, []);
    expect(r).toMatchObject({ musica: null, musicas: [], olharAntes: true });
    expect(r.trechos.length).toBeGreaterThanOrEqual(2);
  });
});

describe.skipIf(!temBanco)('decorar na API', () => {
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
  it('pede login, segue o nível e guarda a prática', async () => {
    expect((await app.inject({ url: '/v1/decorar/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `decorar-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const ver = async (q = '') => RodadaDecorar.parse((await app.inject({ url: `/v1/decorar/rodada${q}`, headers })).json());
    expect(await ver()).toMatchObject({ nivel: 1, musica: null });
    expect((await ver('?nivel=2')).nivel).toBe(2);
    for (const nota of [90, 100]) {
      expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'decorar', nota, nivel: 1 } })).json()).toEqual({ nota, minutos: 3 });
    }
    expect((await ver()).nivel).toBe(2);
  });
});
