import { describe, expect, it } from 'vitest';
import { epocaDe } from './epoca';

const dia = (a: number, m: number, d: number, h = 19) => new Date(a, m - 1, d, h);

describe('épocas do ano', () => {
  it('conhece Natal, Páscoa e Pentecostes, e se cala no resto do ano', () => {
    expect(epocaDe(dia(2026, 12, 6))).toMatchObject({ tema: 'natal', naSemana: false });
    expect(epocaDe(dia(2026, 12, 24))).toMatchObject({ tema: 'natal', naSemana: true });
    expect(epocaDe(dia(2026, 12, 27))).toBeNull();
    expect(epocaDe(dia(2026, 3, 22))).toMatchObject({ tema: 'pascoa', naSemana: false });
    expect(epocaDe(dia(2026, 4, 5, 9))).toMatchObject({ tema: 'pascoa', naSemana: true });
    expect(epocaDe(dia(2026, 3, 15))).toBeNull();
    expect(epocaDe(dia(2026, 5, 24))).toMatchObject({ tema: 'espirito_santo' });
    expect(epocaDe(dia(2026, 8, 16))).toBeNull();
  });

  it('a Sexta-feira Santa pede músicas da cruz, e o Dia da Reforma, hinos', () => {
    expect(epocaDe(dia(2027, 3, 26))).toMatchObject({ tema: 'cruz', naSemana: true });
    expect(epocaDe(dia(2027, 3, 25))).toMatchObject({ tema: 'pascoa' });
    expect(epocaDe(dia(2026, 10, 25))).toMatchObject({ tema: 'hino', naSemana: false });
    expect(epocaDe(dia(2026, 10, 24))).toBeNull();
  });
});
