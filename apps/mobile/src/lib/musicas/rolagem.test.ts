import { expect, it } from 'vitest';
import { avancar, RITMO_NORMAL, velocidade } from './rolagem';

it('chega ao fim da folha junto com o fim da música', () => {
  const v = velocidade(1200, 300, RITMO_NORMAL);
  let y = 0;
  for (let ms = 0; ms < 300_000; ms += 100) y = avancar(y, 1200, v, 100);
  expect(y).toBeCloseTo(1200, 0);
  expect(velocidade(1200, null, RITMO_NORMAL)).toBe(5);
  expect(velocidade(1200, 300, RITMO_NORMAL + 1)).toBeGreaterThan(v);
});

it('não rola a folha que já cabe na tela, não passa do fim e não salta depois de uma pausa', () => {
  expect(velocidade(-30, 300, RITMO_NORMAL)).toBe(0);
  expect(avancar(99, 100, 50, 200)).toBe(100);
  expect(avancar(0, 1000, 4, 60_000)).toBe(1);
});
