import { describe, expect, it } from 'vitest';
import { medidasDe } from './medidas';

describe('medidas dos instrumentos', () => {
  it('o traste 12 fica no meio da corda', () => {
    expect(medidasDe('violao').xDoTraste(12)).toBeCloseTo(12.75);
    expect(medidasDe('baixo').xDoTraste(12)).toBeCloseTo(17);
  });
  it.each(['violao', 'guitarra', 'baixo'] as const)('%s: tocar onde o dedo aperta devolve a mesma corda e casa', (qual) => {
    const m = medidasDe(qual);
    for (let corda = 1; corda <= m.cordas; corda++) for (let casa = 0; casa <= m.casas; casa++) {
      const x = m.xDaCasa(casa);
      expect(m.ondeTocou(x, m.zDaCorda(corda, x))).toEqual({ corda, casa });
    }
  });
  it('fora do braço não toca nada', () => {
    expect(medidasDe('guitarra').ondeTocou(5, 3)).toBeNull();
    expect(medidasDe('guitarra').ondeTocou(24, 0)).toBeNull();
  });
});
