import { describe, expect, it } from 'vitest';
import { NOTAS } from '../tom';
import { mesmoFundo, notasDoFundo } from './notas-do-fundo';

describe('fundo contínuo', () => {
  it('toca só a tônica e a quinta do tom', () => {
    expect(notasDoFundo('G')).toEqual([43, 50, 55, 62, 67]);
    expect(notasDoFundo('C')![0]).toBe(48);
    for (const nota of NOTAS) {
      const notas = notasDoFundo(nota)!;
      expect(new Set(notas.map((m) => (m - notas[0]!) % 12))).toEqual(new Set([0, 7]));
      expect(NOTAS[notas[0]! % 12]).toBe(nota);
      expect(notas[0]).toBeGreaterThanOrEqual(41);
      expect(notas[0]).toBeLessThanOrEqual(52);
    }
  });

  it('maior e menor da mesma nota têm o mesmo fundo; sem tom, não há fundo', () => {
    expect(mesmoFundo('Em', 'E')).toBe(true);
    expect(mesmoFundo('Db', 'C#')).toBe(true);
    expect(mesmoFundo('G', 'A')).toBe(false);
    expect(mesmoFundo(null, null)).toBe(false);
    expect(notasDoFundo('livre')).toBeNull();
  });
});
