import { describe, expect, it } from 'vitest';
import { descreverRegraFixa, lerRegraFixa } from '@mgb/contratos';
import { fraseFixoFora, regraDaEscolha } from './escala-fixa-regra';

describe('escala fixa', () => {
  it('monta a regra a partir das escolhas da tela', () => {
    expect(regraDaEscolha(0, 'toda')).toBe('FREQ=WEEKLY;BYDAY=SU');
    expect(regraDaEscolha(6, '1')).toBe('FREQ=MONTHLY;BYDAY=1SA');
    expect(descreverRegraFixa(lerRegraFixa(regraDaEscolha(5, '-1'))!)).toBe('Última sexta do mês');
  });
});

describe('fraseFixoFora', () => {
  it('diz quem, em quê, quando e por quê', () => {
    expect(fraseFixoFora({ data: '2027-01-05T13:00:00.000Z', nome: 'Bia', funcao: 'Violão', motivo: 'nao_pode' }))
      .toBe('📌 Bia · Violão em 05/01: marcou que não pode.');
    expect(fraseFixoFora({ data: '2027-01-05T13:00:00.000Z', nome: 'Bia', funcao: 'Violão', motivo: 'outro' }))
      .toBe('📌 Bia · Violão em 05/01: ainda não está na escala.');
  });
});
