import { describe, expect, it } from 'vitest';
import { textoDaDevolucao } from './devolucao';

describe('devolução do equipamento', () => {
  const hoje = new Date(2026, 11, 31, 10);
  it('fala o dia do jeito mais útil', () => {
    expect(textoDaDevolucao('2026-12-28', hoje)).toEqual({ texto: 'Devia ter voltado em 28/12', atrasado: true });
    expect(textoDaDevolucao('2026-12-31', hoje).texto).toBe('Volta hoje');
    expect(textoDaDevolucao('2027-01-01', hoje).texto).toBe('Volta amanhã');
    expect(textoDaDevolucao('2027-01-07', hoje)).toEqual({ texto: 'Volta até 07/01', atrasado: false });
  });
});
