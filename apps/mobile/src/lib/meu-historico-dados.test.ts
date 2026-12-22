import { describe, expect, it } from 'vitest';
import { fraseDoHistorico, mesCurto } from './meu-historico-dados';

const base = { vezes: 0, recusou: 0, veio: 0, faltou: 0, funcoes: [], porMes: [] };

describe('meu histórico', () => {
  it('nome curto do mês, com o ano se pedir', () => {
    expect(mesCurto('2026-12')).toBe('dez');
    expect(mesCurto('2027-01', true)).toBe('jan de 2027');
  });
  it('frase do Tico', () => {
    expect(fraseDoHistorico(base, '3 meses')).toBe('Você ainda não tocou nos últimos 3 meses. Quando a liderança te escalar, aparece aqui.');
    expect(fraseDoHistorico({
      ...base, vezes: 5, veio: 3, funcoes: [{ funcao: 'Voz', vezes: 4 }, { funcao: 'Violão', vezes: 1 }],
      porMes: [{ mes: '2026-11', vezes: 2 }, { mes: '2026-12', vezes: 3 }],
    }, '3 meses')).toBe('Você tocou 5 vezes nos últimos 3 meses, mais como Voz. O mês mais puxado foi dez, com 3 vezes. Veio em todas as chamadas. 👏');
    expect(fraseDoHistorico({ ...base, vezes: 1, faltou: 1, funcoes: [{ funcao: 'Baixo', vezes: 1 }], porMes: [{ mes: '2026-12', vezes: 1 }] }, '12 meses'))
      .toBe('Você tocou 1 vez nos últimos 12 meses, como Baixo. Faltou 1 vez na chamada.');
  });
});
