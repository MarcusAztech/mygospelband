import { describe, expect, it } from 'vitest';
import { diaEMes, lembreteDoGrupo, mesesParaPedir, prazoEmDias } from './disponibilidade';

describe('disponibilidade do mês', () => {
  it('sugere os próximos meses, virando o ano', () => {
    expect(mesesParaPedir(new Date(2026, 11, 22))).toEqual(['2027-01', '2027-02', '2027-03']);
  });
  it('prazo às 23h de Brasília', () => {
    const p = prazoEmDias(5, new Date('2026-12-22T01:00:00Z')); // 21/12 22h em Brasília
    expect(p).toBe('2026-12-27T02:00:00.000Z');
    expect(diaEMes(p)).toBe('26/12');
  });
  it('lembrete para o grupo com quem falta', () => {
    expect(lembreteDoGrupo('2027-01', '2026-12-27T02:00:00.000Z', ['Ana Souza', 'Bia'], 'https://x/indisponibilidade'))
      .toBe('Pessoal, estou montando a escala de janeiro. Marquem até 26/12 os dias em que não podem tocar (falta: Ana, Bia). Leva um minuto: https://x/indisponibilidade');
  });
});
