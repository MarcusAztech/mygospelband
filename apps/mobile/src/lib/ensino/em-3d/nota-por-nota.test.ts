import { expect, it } from 'vitest';
import { maoNotaPorNota } from './nota-por-nota';

const caminho = [{ corda: 6 }, { corda: 5 }, { corda: 5 }];

it('na guitarra, a palheta desce e sobe, uma nota de cada vez', () => {
  expect(maoNotaPorNota('guitarra', caminho, null)).toEqual({ jeito: 'batida', vez: null, proxima: { sentido: 'baixo', cordas: [6, 6] } });
  expect(maoNotaPorNota('guitarra', caminho, 1)).toEqual({ jeito: 'batida', vez: { sentido: 'cima', cordas: [5, 5] }, proxima: { sentido: 'baixo', cordas: [5, 5] } });
});

it('na última nota, a palheta já espera a primeira', () => {
  expect(maoNotaPorNota('guitarra', caminho, 2)).toMatchObject({ vez: { sentido: 'baixo' }, proxima: { sentido: 'baixo', cordas: [6, 6] } });
});

it('no contrabaixo, indicador e médio se revezam; no violão a aula não diz que mão usar', () => {
  expect(maoNotaPorNota('baixo', [{ corda: 4 }, { corda: 3 }], 1)).toEqual({ jeito: 'alterna', cordas: { M: 3, I: 4 }, vez: 'M' });
  expect(maoNotaPorNota('violao', caminho, 0)).toBeNull();
  expect(maoNotaPorNota('guitarra', [], null)).toBeNull();
});
