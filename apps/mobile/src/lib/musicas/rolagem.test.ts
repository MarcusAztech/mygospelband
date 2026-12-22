import { expect, it } from 'vitest';
import { avancar, RITMO_NORMAL, velocidade, virar } from './rolagem';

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

it('o pedal vira a folha deixando um pedaço à vista e, no fim, pede a troca de música', () => {
  expect(virar(0, 1000, 500, 'proxima')).toBe(400);
  expect(virar(800, 1000, 500, 'proxima')).toBe(1000);
  expect(virar(998, 1000, 500, 'proxima')).toBeNull();
  expect(virar(0, -80, 500, 'proxima')).toBeNull();
  expect(virar(300, 1000, 500, 'anterior')).toBe(0);
  expect(virar(0, 1000, 500, 'anterior')).toBeNull();
});
