import { describe, expect, it } from 'vitest';
import { domingoDePascoa, epocaDe } from './epoca';

const dia = (a: number, m: number, d: number, h = 19) => new Date(a, m - 1, d, h);

describe('épocas do ano', () => {
  it('acerta o domingo de Páscoa', () => {
    const datas = [2024, 2025, 2026, 2027, 2028, 2038].map((a) => domingoDePascoa(a)).map((d) => `${d.getDate()}/${d.getMonth() + 1}`);
    expect(datas).toEqual(['31/3', '20/4', '5/4', '28/3', '16/4', '25/4']);
  });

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
});
