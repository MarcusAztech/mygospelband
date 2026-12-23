import { describe, expect, it } from 'vitest';
import { abaInicial, abasDoMinisterio } from './abas';

describe('abas da página do ministério', () => {
  it('"Cuidar" só para a liderança', () => {
    expect(abasDoMinisterio(false).map((a) => a.aba)).toEqual(['escalas', 'pessoas', 'juntos', 'recursos']);
    expect(abasDoMinisterio(true).map((a) => a.aba)).toContain('cuidar');
  });
  it('abre na aba do link, ou em escalas', () => {
    expect(abaInicial('juntos', false)).toBe('juntos');
    expect(abaInicial('cuidar', false)).toBe('escalas');
    expect(abaInicial('cuidar', true)).toBe('cuidar');
    expect(abaInicial(undefined, true)).toBe('escalas');
    expect(abaInicial('xyz', true)).toBe('escalas');
  });
});
