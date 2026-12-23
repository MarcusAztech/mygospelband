import { describe, expect, it } from 'vitest';
import { aproximarTons, distancia, moverTom, tomNaParte } from './ajustar-lista';

const lista = (...tons: string[]) => tons.map((tom, id) => ({ id, tom }));

describe('ajustar a lista inteira', () => {
  it('sobe e desce o tom, dando a volta e guardando o menor', () => {
    expect([moverTom('G', -1), moverTom('C', -1), moverTom('Bm', 1), moverTom('Db', 1)]).toEqual(['F#', 'B', 'Cm', 'D']);
    expect([moverTom('', 1), moverTom('Cb', 1)]).toEqual(['', 'Cb']);
  });

  it('mede a distância pelas quintas', () => {
    expect([['G', 'G'], ['G', 'Em'], ['G', 'D'], ['G', 'C'], ['G', 'A'], ['C', 'F#'], ['G', '']].map(([a, b]) => distancia(a!, b!)))
      .toEqual([0, 0, 1, 1, 2, 6, 3]);
  });

  it('aproxima os tons do meio sem tirar a primeira e a última do lugar', () => {
    const r = aproximarTons(lista('G', 'E', 'D', 'A', 'B'))!;
    expect(r.map((i) => i.tom)).toEqual(['G', 'D', 'A', 'E', 'B']);
    expect(r).toHaveLength(5);
  });

  it('não mexe quando já está bom ou quando não há o que trocar', () => {
    expect(aproximarTons(lista('G', 'D', 'A'))).toBeNull();
    expect(aproximarTons(lista('C', 'F#'))).toBeNull();
    expect(aproximarTons(lista('G', 'G', 'G', 'G'))).toBeNull();
    expect(aproximarTons([])).toBeNull();
  });
});

it('o tom da banda soma o que já mudou até a parte, e volta se a parte repetida é de antes', () => {
  const partes = [{}, { mudaTom: 2 }, {}, { mudaTom: 1 }];
  expect([0, 1, 2, 3].map((n) => tomNaParte('Bm', partes, n))).toEqual(['Bm', 'C#m', 'C#m', 'Dm']);
  expect(tomNaParte('A', partes, 0)).toBe('A');
});
