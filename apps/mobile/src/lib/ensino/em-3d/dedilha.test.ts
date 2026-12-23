import { expect, it } from 'vitest';
import { cordasDaMao, dizerDedilha } from './dedilha';

it('o polegar fica na corda mais grossa do acorde e os outros, um em cada corda fina', () => {
  expect(cordasDaMao([3, 2, 0, 0, 0, 3])).toEqual({ P: 6, I: 3, M: 2, A: 1 });
  expect(cordasDaMao([null, null, 0, 2, 3, 2])).toEqual({ P: 4, I: 3, M: 2, A: 1 });
});

it('acorde só nas cordas finas não tem corda para o polegar', () => {
  expect(cordasDaMao([null, null, null, 2, 3, 2])).toEqual({ I: 3, M: 2, A: 1 });
});

it('diz em voz alta a corda de cada dedo', () => {
  expect(dizerDedilha({ P: 5, I: 3, M: 2, A: 1 })).toBe('Na mão que toca: polegar na 5ª corda, indicador na 3ª, médio na 2ª e anelar na 1ª.');
});
