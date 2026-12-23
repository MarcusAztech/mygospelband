import { expect, it } from 'vitest';
import { seguinteDoAquecimento, voltasEmUmMinuto } from './aquecer-maos';

it('dá voltas inteiras, o mais perto possível de um minuto, e nunca menos de uma', () => {
  expect(voltasEmUmMinuto(4, 60)).toBe(15);
  expect(voltasEmUmMinuto(24, 60)).toBe(3);
  expect(voltasEmUmMinuto(24, 100)).toBe(4);
  expect(voltasEmUmMinuto(24, 10)).toBe(1);
});

it('troca de exercício só quando as voltas acabam, e termina depois do último', () => {
  const ids = ['a', 'b', 'c'];
  expect(seguinteDoAquecimento(ids, 'a', 2, 3)).toBe('a');
  expect(seguinteDoAquecimento(ids, 'a', 3, 3)).toBe('b');
  expect(seguinteDoAquecimento(ids, 'c', 3, 3)).toBeNull();
  // Na contagem ainda não passou nada.
  expect(seguinteDoAquecimento(ids, 'b', -1, 1)).toBe('b');
});
