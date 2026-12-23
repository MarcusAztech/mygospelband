import { describe, expect, it } from 'vitest';
import { ondeTocou, xDaCasa, xDoTraste, zDaCorda } from './medidas';

describe('medidas da guitarra', () => {
  it('o traste 12 fica no meio da corda', () => { expect(xDoTraste(12)).toBeCloseTo(12.75); });
  it('tocar onde o dedo aperta devolve a mesma corda e casa', () => {
    for (let corda = 1; corda <= 6; corda++) for (let casa = 0; casa <= 22; casa++) {
      const x = xDaCasa(casa);
      expect(ondeTocou(x, zDaCorda(corda, x))).toEqual({ corda, casa });
    }
  });
  it('fora do braço não toca nada', () => {
    expect(ondeTocou(5, 3)).toBeNull();
    expect(ondeTocou(24, 0)).toBeNull();
  });
});
