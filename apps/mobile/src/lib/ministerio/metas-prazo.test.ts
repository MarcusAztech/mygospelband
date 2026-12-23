import { describe, expect, it } from 'vitest';
import { prazoDaquiA, textoDoPrazo } from './metas-prazo';

describe('prazo das metas', () => {
  const hoje = new Date(2026, 11, 23, 10);
  it('fala o prazo do jeito mais útil', () => {
    expect(textoDoPrazo('2026-12-22', hoje)).toEqual({ texto: 'passou do prazo', atrasada: true });
    expect(textoDoPrazo('2026-12-23', hoje).texto).toBe('o prazo é hoje');
    expect(textoDoPrazo('2026-12-24', hoje).texto).toBe('o prazo é amanhã');
    expect(textoDoPrazo('2026-12-28', hoje).texto).toBe('faltam 5 dias');
    expect(textoDoPrazo('2026-12-31', hoje).texto).toBe('até 31 de dez');
    expect(textoDoPrazo('2027-03-31', hoje).texto).toBe('até 31 de mar de 2027');
  });
  it('atalhos de prazo contam a partir de hoje', () => {
    expect(prazoDaquiA(30, hoje)).toBe('2027-01-22');
    expect(prazoDaquiA(90, hoje)).toBe('2027-03-23');
  });
});
