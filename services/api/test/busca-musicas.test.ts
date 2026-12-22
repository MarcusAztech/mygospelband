import { describe, expect, it, vi } from 'vitest';
import { BuscaMusicas, type BuscarComAgente } from '../src/servicos/busca-musicas.js';

const resposta = (recordings: unknown) => ({ ok: true, json: async () => ({ recordings }) });
const gravacao = (title: string, artista: string, mais: object = {}) => ({ title, 'artist-credit': [{ name: artista }], ...mais });

describe('busca de músicas', () => {
  it('traz título, artista, versão e duração, sem repetir a mesma gravação', async () => {
    const buscar = vi.fn<BuscarComAgente>(async () => resposta([
      gravacao('Canção Um (Ao Vivo)', 'Banda A', { length: 245_300 }), gravacao('Canção Um (ao vivo)', 'Banda A'),
      gravacao('Canção Um', 'Banda A'), gravacao('Canção Um', 'Banda B', { disambiguation: 'acústico' }),
      { title: 'Dueto', 'artist-credit': [{ name: 'Ana', joinphrase: ' & ' }, { name: 'Beto' }] }, { title: 5 }, {},
    ]));
    expect(await new BuscaMusicas(buscar, 0).procurar('Canção Um')).toEqual([
      { titulo: 'Canção Um', interprete: 'Banda A', versao: 'Ao vivo', duracaoSegundos: 245 },
      { titulo: 'Canção Um', interprete: 'Banda A', versao: null, duracaoSegundos: null },
      { titulo: 'Canção Um', interprete: 'Banda B', versao: 'Acústica', duracaoSegundos: null },
      { titulo: 'Dueto', interprete: 'Ana & Beto', versao: null, duracaoSegundos: null },
    ]);
    const [url, opcoes] = buscar.mock.calls[0]!;
    expect(new URL(url).searchParams.get('query')).toBe('(recording:cancao OR artist:cancao) AND (recording:um OR artist:um)');
    expect(opcoes.headers['user-agent']).toMatch(/^MyGospelBand\//);
  });

  it('o que a pessoa digita não vira comando da busca', async () => {
    const buscar = vi.fn<BuscarComAgente>(async () => resposta([]));
    const b = new BuscaMusicas(buscar, 0);
    await b.procurar('graça" OR artist:*');
    expect(new URL(buscar.mock.calls[0]![0]).searchParams.get('query')).not.toMatch(/["*]/);
    expect(await b.procurar(' "* ')).toEqual([]);
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('guarda a resposta, junta pedidos iguais e respeita o intervalo', async () => {
    const horas: number[] = [];
    const b = new BuscaMusicas(async () => { horas.push(Date.now()); return resposta([]); }, 60);
    await Promise.all([b.procurar('um'), b.procurar('Um!'), b.procurar('dois'), b.procurar('três')]);
    await b.procurar('dois');
    expect(horas).toHaveLength(3);
    expect(horas[1]! - horas[0]!).toBeGreaterThanOrEqual(55);
    expect(horas[2]! - horas[1]!).toBeGreaterThanOrEqual(55);
  });

  it('fila cheia ou falha devolve nulo, e a falha não fica guardada', async () => {
    const b = new BuscaMusicas(async () => resposta([]), 50);
    const r = await Promise.all(Array.from({ length: 8 }, (_, i) => b.procurar(`termo ${i}`)));
    expect(r.filter((x) => x === null).length).toBeGreaterThanOrEqual(1);
    let ok = false;
    const c = new BuscaMusicas(async () => ({ ...resposta([]), ok }), 0);
    expect(await c.procurar('x')).toBeNull();
    ok = true;
    expect(await c.procurar('x')).toEqual([]);
  });
});
