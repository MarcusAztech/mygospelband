import type { Musica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { ordenarMusicas, ORDENS, proximaOrdem } from './ordenar';

const m = (titulo: string, ultimaVez: string | null, vezesRecentes = 0) => ({ titulo, uso: { ultimaVez, vezesRecentes } }) as unknown as Musica;
const lista = [m('A', null), m('B', '2026-10-01T12:00:00Z', 1), m('C', '2026-12-01T12:00:00Z', 4), { titulo: 'D' } as Musica];
const nomes = (l: Musica[]) => l.map((x) => x.titulo).join('');

it('ordena pelo uso e deixa no fim quem nunca foi tocada', () => {
  expect(ORDENS.map((o) => nomes(ordenarMusicas(lista, o)))).toEqual(['ABCD', 'CBAD', 'CBAD', 'BCAD']);
  expect(nomes(lista)).toBe('ABCD');
});

it('o botão passa por todas e volta', () => {
  expect(ORDENS.map(proximaOrdem)).toEqual(['tocadas', 'recentes', 'tempo', 'nome']);
});
