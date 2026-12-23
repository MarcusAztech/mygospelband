import { podeMarcarCheguei } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';

describe('janela do "Cheguei"', () => {
  const comeco = new Date('2026-12-27T21:00:00Z');
  const em = (min: number) => new Date(comeco.getTime() + min * 60_000);
  it('abre 2 horas antes e fecha 2 horas depois do começo', () => {
    expect(podeMarcarCheguei(comeco, em(-121))).toBe(false);
    expect(podeMarcarCheguei(comeco, em(-120))).toBe(true);
    expect(podeMarcarCheguei(comeco.toISOString(), em(0))).toBe(true);
    expect(podeMarcarCheguei(comeco, em(120))).toBe(true);
    expect(podeMarcarCheguei(comeco, em(121))).toBe(false);
  });
});
