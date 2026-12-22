import { descreverDiaFixo, escreverRegraFixa, indisponivelEm, lerRegraFixa, novoDiaFixo } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';

// Datas em Brasília (UTC−3).
const br = (s: string) => new Date(`${s}-03:00`);

describe('dias fixos', () => {
  it('lê e escreve a regra', () => {
    expect(lerRegraFixa('FREQ=WEEKLY;BYDAY=SU')).toEqual({ semana: 0, ordem: null });
    expect(lerRegraFixa('FREQ=MONTHLY;BYDAY=-1SA')).toEqual({ semana: 6, ordem: -1 });
    expect(lerRegraFixa('FREQ=MONTHLY;BYDAY=SU')).toBeNull();
    expect(lerRegraFixa('FREQ=DAILY')).toBeNull();
    expect(escreverRegraFixa({ semana: 3, ordem: 2 })).toBe('FREQ=MONTHLY;BYDAY=2WE');
  });

  it('todo domingo de manhã: pega o culto das 9h e deixa o das 19h', () => {
    const i = { ...novoDiaFixo({ semana: 0, ordem: null }, 'manha', br('2027-01-05T15:00:00')) };
    expect(indisponivelEm(i, br('2027-01-10T09:00:00'))).toBe(true);
    expect(indisponivelEm(i, br('2027-01-10T19:00:00'))).toBe(false);
    expect(indisponivelEm(i, br('2027-01-11T09:00:00'))).toBe(false);
    // Antes de marcar não vale.
    expect(indisponivelEm(i, br('2027-01-03T09:00:00'))).toBe(false);
    expect(descreverDiaFixo(i)).toBe('Todo domingo, de manhã');
  });

  it('1º e último do mês', () => {
    const primeiro = novoDiaFixo({ semana: 6, ordem: 1 }, 'dia', br('2027-01-01T08:00:00'));
    expect(indisponivelEm(primeiro, br('2027-01-02T20:00:00'))).toBe(true);
    expect(indisponivelEm(primeiro, br('2027-01-09T20:00:00'))).toBe(false);
    expect(descreverDiaFixo(primeiro)).toBe('Todo 1º sábado do mês');
    const ultima = novoDiaFixo({ semana: 5, ordem: -1 }, 'noite', br('2027-01-01T08:00:00'));
    expect(indisponivelEm(ultima, br('2027-01-29T19:30:00'))).toBe(true);
    expect(indisponivelEm(ultima, br('2027-01-22T19:30:00'))).toBe(false);
    expect(indisponivelEm(ultima, br('2027-01-29T10:00:00'))).toBe(false);
    expect(descreverDiaFixo(ultima)).toBe('Última sexta do mês, à noite');
  });

  it('período comum continua igual', () => {
    const p = { inicio: br('2027-01-10T00:00:00').toISOString(), fim: br('2027-01-12T23:59:59').toISOString(), recorrencia: null };
    expect(indisponivelEm(p, br('2027-01-11T19:00:00'))).toBe(true);
    expect(indisponivelEm(p, br('2027-01-13T19:00:00'))).toBe(false);
  });
});
