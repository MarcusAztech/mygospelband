import { fraseDoMeuMes } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { prontaEm } from './prontas';

describe('frases que vêm prontas dos contratos', () => {
  it('traduz pendências, dia fixo e o resumo do mês', () => {
    expect(prontaEm('en', 'Ana não pode ir (Baixo)')).toBe('Ana can\'t make it (Bass)');
    expect(prontaEm('es', 'falta Baixo')).toBe('falta Bajo');
    expect(prontaEm('en', 'Todo domingo, de manhã')).toBe('Every Sunday, mornings');
    expect(prontaEm('es', 'Última sexta do mês')).toBe('Último viernes del mes');
    expect(prontaEm('en', fraseDoMeuMes({ mes: '2026-12', encontros: 0, minPorMes: null, maxPorMes: null })))
      .toBe('You\'re not in any gathering in December yet.');
    expect(prontaEm('pt', 'sem repertório')).toBe('sem repertório');
  });
});
