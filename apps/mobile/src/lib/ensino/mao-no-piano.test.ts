import { expect, it } from 'vitest';
import { escalaMaior, passoDaEscala, PASSOS_DA_ESCALA, teclaDoDedo } from './mao-no-piano';

it('na escala, o dedo da vez cai sempre na tecla da vez, nas duas mãos', () => {
  for (const lado of ['direita', 'esquerda'] as const) {
    for (let n = 0; n < PASSOS_DA_ESCALA; n++) {
      const mao = passoDaEscala(lado, n);
      expect([lado, n, teclaDoDedo(mao, mao.ativo!)]).toEqual([lado, n, n]);
    }
  }
});

it('o desenho tom, tom, semitom dá a escala de Dó e a de Sol com o Fá#', () => {
  expect(escalaMaior(60)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
  expect(escalaMaior(67)).toEqual([67, 69, 71, 72, 74, 76, 78, 79]);
});
