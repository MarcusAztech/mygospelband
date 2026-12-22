import { fraseDoMeuMes } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';

describe('seu mês na escala', () => {
  const m = (encontros: number, maxPorMes: number | null = null, minPorMes: number | null = null) => ({ mes: '2026-12', encontros, maxPorMes, minPorMes });
  it('conta os encontros e compara com o que a pessoa pediu', () => {
    expect(fraseDoMeuMes(m(0))).toBe('Em dezembro você ainda não está em nenhum encontro.');
    expect(fraseDoMeuMes(m(1))).toBe('Em dezembro você está em 1 encontro.');
    expect(fraseDoMeuMes(m(2, 2))).toBe('Em dezembro você está em 2 encontros. Chegou no seu limite: o rodízio não põe você em mais nenhum.');
    expect(fraseDoMeuMes(m(3, 2))).toBe('Em dezembro você está em 3 encontros. Passa das 2 vezes que você topa: dá para pedir troca.');
    expect(fraseDoMeuMes(m(1, null, 3))).toBe('Em dezembro você está em 1 encontro. Você pediu pelo menos 3: o rodízio põe você na frente da fila.');
    expect(fraseDoMeuMes(m(3, null, 3))).toBe('Em dezembro você está em 3 encontros.');
  });
});
