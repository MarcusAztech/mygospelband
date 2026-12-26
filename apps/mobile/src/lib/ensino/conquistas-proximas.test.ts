import type { Conquista } from '@mgb/contratos';
import { expect, test } from 'vitest';
import { proximasConquistas } from './conquistas-proximas';

const c = (id: string, atual: number, alvo: number, ganha = false) => ({ id, atual, alvo, ganha }) as unknown as Conquista;

test('mostra primeiro o que está mais perto, sem as já ganhas', () => {
  const lista = [c('aula', 0, 1), c('tres', 1, 3), c('ganha', 1, 1, true), c('semana', 1, 7), c('dez', 0, 10)];
  expect(proximasConquistas(lista).map((x) => x.id)).toEqual(['tres', 'semana', 'aula']);
});
