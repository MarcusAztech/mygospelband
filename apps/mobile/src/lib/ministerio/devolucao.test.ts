import { describe, expect, it } from 'vitest';
import { textoDaDevolucao, textoDaRevisao } from './devolucao';

describe('devolução do equipamento', () => {
  const hoje = new Date(2026, 11, 31, 10);
  it('fala o dia do jeito mais útil', () => {
    expect(textoDaDevolucao('2026-12-28', hoje)).toEqual({ texto: 'Devia ter voltado em 28/12', atrasado: true });
    expect(textoDaDevolucao('2026-12-31', hoje).texto).toBe('Volta hoje');
    expect(textoDaDevolucao('2027-01-01', hoje).texto).toBe('Volta amanhã');
    expect(textoDaDevolucao('2027-01-07', hoje)).toEqual({ texto: 'Volta até 07/01', atrasado: false });
  });
});

describe('textoDaRevisao', () => {
  const hoje = new Date(2026, 11, 23, 10);
  it('fala vencida, hoje e o próximo dia com o intervalo', () => {
    expect(textoDaRevisao('2026-12-01', 3, hoje)).toEqual({ texto: 'Revisão vencida desde 01/12/2026 (a cada 3 meses)', vencida: true });
    expect(textoDaRevisao('2026-12-23', 1, hoje)).toEqual({ texto: 'Revisão vence hoje (todo mês)', vencida: true });
    expect(textoDaRevisao('2027-03-23', 3, hoje)).toEqual({ texto: 'Próxima revisão em 23/03/2027 (a cada 3 meses)', vencida: false });
  });
});
