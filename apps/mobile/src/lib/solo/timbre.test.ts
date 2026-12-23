import { describe, expect, it } from 'vitest';
import { curvaDaValvula, TIMBRES, timbreDe } from './timbre';

describe('timbre', () => {
  it('reconhece o timbre pronto e avisa quando a pessoa mexeu', () => {
    expect(timbreDe({ ...TIMBRES.rock.ajustes, base: 0.4 })).toBe('rock');
    expect(timbreDe({ ...TIMBRES.rock.ajustes, eco: 0.9, base: 0.4 })).toBeNull();
  });
  it('a válvula sobe sempre e não passa de 1', () => {
    const c = curvaDaValvula();
    for (let i = 1; i < c.length; i++) expect(c[i]!).toBeGreaterThanOrEqual(c[i - 1]!);
    expect(Math.max(...c.map(Math.abs))).toBeLessThanOrEqual(1);
    expect(Math.abs(c[1024]!)).toBeLessThan(0.01);
  });
});
