import type { Culto, Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { conferirLista } from './conferir-lista';

const hoje = Date.parse('2026-12-20T22:00:00Z');
const culto = (id: string, dias: number, titulos: string[] = [], tipo = 'culto') =>
  ({ id, tipo, data: new Date(hoje + dias * 864e5).toISOString(), repertorio: titulos.map((t) => ({ musicaId: t, titulo: t })) }) as unknown as Culto;
const musicas = (l: [string, number | null, string?][]) =>
  new Map(l.map(([id, bpm, situacao]) => [id, { id, titulo: id, bpm, situacao: situacao ?? null, versoes: [] } as unknown as Musica]));
const itens = (ids: string[], canta: (string | null)[] = []) => ids.map((id, n) => ({ musicaId: id, titulo: id, versaoId: null, cantaId: canta[n] ?? null }));

describe('conferir o repertório', () => {
  const m = musicas([['A', 70], ['B', 72], ['C', 65], ['D', 80], ['E', 120], ['N1', null, 'aprendendo'], ['N2', null, 'aprendendo']]);

  it('fica calado numa lista sem problema', () => {
    expect(conferirLista(itens(['E', 'A', 'B', 'C'], ['ana', 'ana', 'ana', 'beto']), m, culto('x', 0), [culto('longe', 21, ['A']), culto('ens', 1, ['A'], 'ensaio')])).toEqual([]);
  });

  it('avisa a dobrada e a que está em outro culto perto, sem contar o próprio', () => {
    const avisos = conferirLista(itens(['A', 'E', 'A']), m, culto('x', 0), [culto('x', 0, ['A']), culto('y', 7, ['A', 'E', 'B'])]);
    expect(avisos[0]).toBe('A: está duas vezes na lista.');
    expect(avisos[1]).toMatch(/^A e E: também em /);
    expect(avisos).toHaveLength(2);
  });

  it('avisa a que foi tocada há pouco num culto que já passou', () => {
    const com = (dias: number) => new Map([['A', { ...m.get('A')!, uso: { ultimaVez: new Date(hoje - dias * 864e5).toISOString() } } as unknown as Musica]]);
    expect(conferirLista(itens(['A']), com(7), culto('x', 0), [])).toEqual(['A: foi tocada nas duas semanas antes deste encontro.']);
    expect(conferirLista(itens(['A']), com(20), culto('x', 0), [])).toEqual([]);
    expect(conferirLista(itens(['A']), com(0), culto('x', 0), [])).toEqual([]);
  });

  it('avisa voz sem descanso, muitas lentas seguidas e mais de uma música nova', () => {
    expect(conferirLista(itens(['E', 'A', 'B', 'C', 'D'], [null, 'ana', 'ana', 'ana', 'ana']), m, culto('x', 0), []))
      .toEqual(['A mesma pessoa canta da 2ª à 5ª, sem descanso para a voz.', 'Da 2ª à 5ª, todas são lentas.']);
    expect(conferirLista(itens(['N1', 'E', 'N2']), m, culto('x', 0), [])).toEqual([expect.stringMatching(/aprendendo N1 e N2/)]);
  });

  it('avisa a emenda com troca de tom grande e a que não tem próxima', () => {
    const com = (tons: string[], recados: string[]) => itens(['E', 'A']).map((i, n) => ({ ...i, tom: tons[n] ?? '', recado: recados[n] ?? '' }));
    expect(conferirLista(com(['C', 'F#'], ['Emenda na próxima']), m, culto('x', 0), [])).toEqual(['E emenda em A, de C para F#. Combinem a passagem no ensaio.']);
    expect(conferirLista(com(['C', 'D'], ['Emenda na próxima']), m, culto('x', 0), [])).toEqual([]);
    expect(conferirLista(com(['C', 'D'], ['', 'Emenda na próxima']), m, culto('x', 0), [])).toEqual([expect.stringMatching(/última da lista/)]);
  });

  it('não opina sobre ensaio', () => {
    expect(conferirLista(itens(['A', 'A']), m, culto('x', 0, [], 'ensaio'), [])).toEqual([]);
  });
});
