import { describe, expect, it } from 'vitest';
import { CHEGADA_MS, esperaNaFila, numeroNoTempo, particulas } from './fila';

describe('entrada dos cartões', () => {
  it('um depois do outro, com teto', () => {
    expect(esperaNaFila(0, 0)).toBe(0);
    expect(esperaNaFila(2, 0)).toBeGreaterThan(esperaNaFila(1, 0));
    expect(esperaNaFila(40, 0)).toBe(esperaNaFila(7, 0));
  });
  it('o que chega depois não espera', () => expect(esperaNaFila(5, CHEGADA_MS + 1)).toBe(0));
});

describe('número que sobe', () => {
  it('começa em zero e termina no valor certo', () => {
    expect(numeroNoTempo(87, 0)).toBe(0);
    expect(numeroNoTempo(87, 1)).toBe(87);
    expect(numeroNoTempo(87, 3)).toBe(87);
  });
});

it('a festa se abre para os dois lados', () => {
  const p = particulas(12);
  expect(p).toHaveLength(12);
  expect(p[0]!.x).toBe(-p[11]!.x);
  expect(particulas(1)[0]!.x).toBe(0);
});
