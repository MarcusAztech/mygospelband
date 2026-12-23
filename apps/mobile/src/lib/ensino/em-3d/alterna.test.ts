import { expect, it } from 'vitest';
import { alternaNaLinha, dizerAlterna } from './alterna';

// Dois acordes: G com três notas, D com duas.
const linha = [[{ corda: 4 }, { corda: 2 }, { corda: 3 }], [{ corda: 3 }, { corda: 2 }]];

it('indicador e médio se revezam pela linha inteira, sem recomeçar em cada acorde', () => {
  expect(alternaNaLinha(linha, { acorde: 0, nota: 0, volta: 0 })).toEqual({ jeito: 'alterna', cordas: { I: 4, M: 2 }, vez: 'I' });
  expect(alternaNaLinha(linha, { acorde: 0, nota: 1, volta: 0 })).toEqual({ jeito: 'alterna', cordas: { M: 2, I: 3 }, vez: 'M' });
  expect(alternaNaLinha(linha, { acorde: 1, nota: 0, volta: 0 })).toMatchObject({ vez: 'M', cordas: { M: 3, I: 2 } });
});

it('na volta, o revezamento continua de onde estava', () => {
  expect(alternaNaLinha(linha, { acorde: 1, nota: 1, volta: 0 })).toMatchObject({ vez: 'I', cordas: { I: 2, M: 4 } });
  expect(alternaNaLinha(linha, { acorde: 0, nota: 0, volta: 1 })).toMatchObject({ vez: 'M' });
});

it('parada, os dois dedos esperam as primeiras notas do acorde olhado', () => {
  expect(alternaNaLinha(linha, null, 1)).toEqual({ jeito: 'alterna', cordas: { I: 3, M: 2 }, vez: null });
  expect(alternaNaLinha([[]], null)).toBeNull();
});

it('com uma nota só, os dois ficam na mesma corda', () => {
  expect(alternaNaLinha([[{ corda: 4 }]], null)).toMatchObject({ cordas: { I: 4, M: 4 } });
});

it('diz em voz alta quem toca', () => {
  expect(dizerAlterna()).toBe('Na mão que toca: indicador e médio se revezam, com o polegar apoiado.');
});
