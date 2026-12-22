import { describe, expect, it } from 'vitest';
import { descreverRegraFixa, lerRegraFixa } from '@mgb/contratos';
import { regraDaEscolha } from './escala-fixa-regra';

describe('escala fixa', () => {
  it('monta a regra a partir das escolhas da tela', () => {
    expect(regraDaEscolha(0, 'toda')).toBe('FREQ=WEEKLY;BYDAY=SU');
    expect(regraDaEscolha(6, '1')).toBe('FREQ=MONTHLY;BYDAY=1SA');
    expect(descreverRegraFixa(lerRegraFixa(regraDaEscolha(5, '-1'))!)).toBe('Última sexta do mês');
  });
});
