import { expect, it } from 'vitest';
import type { Ponto } from './linha-da-voz';
import { notaParada, vozNoBraco } from './voz-no-instrumento';

const cantando = (...midis: (number | null)[]): Ponto[] => midis.map((midi, i) => ({ t: i * 50, midi }));

it('só acende a nota em que a voz parou um instante', () => {
  expect(notaParada(cantando(57, 57.2, 56.9, 57.1, 57))).toBe(57);
  expect(notaParada(cantando(57, 57, 58, 59, 60))).toBeNull();
  expect(notaParada(cantando(57, 57))).toBeNull();
  expect(notaParada([])).toBeNull();
});

it('em silêncio, não acha nota nova', () => {
  expect(notaParada(cantando(57, 57, 57, 57, null))).toBeNull();
});

it('no meio do caminho entre duas notas, espera a voz decidir', () => {
  expect(notaParada(cantando(57.45, 57.5, 57.55, 57.5, 57.45))).toBeNull();
});

it('no violão, a mesma altura da voz, perto da ponta do braço', () => {
  expect(vozNoBraco(57, 'violao')).toEqual({ lugar: { corda: 3, casa: 2 }, oitavas: 0 });
  expect(vozNoBraco(64, 'violao')).toEqual({ lugar: { corda: 1, casa: 0 }, oitavas: 0 });
});

it('o que não cabe nas primeiras casas muda de oitava, e isso é dito', () => {
  expect(vozNoBraco(76, 'violao')).toEqual({ lugar: { corda: 1, casa: 0 }, oitavas: -1 });
  expect(vozNoBraco(36, 'violao')).toEqual({ lugar: { corda: 5, casa: 3 }, oitavas: 1 });
  expect(vozNoBraco(57, 'baixo')).toEqual({ lugar: { corda: 1, casa: 2 }, oitavas: -1 });
});

it('toda nota que se canta tem lugar nas primeiras casas', () => {
  for (const onde of ['violao', 'baixo'] as const) for (let n = 33; n <= 88; n++) {
    const { lugar } = vozNoBraco(n, onde);
    expect(lugar.casa).toBeGreaterThanOrEqual(0);
    expect(lugar.casa).toBeLessThanOrEqual(4);
  }
});
