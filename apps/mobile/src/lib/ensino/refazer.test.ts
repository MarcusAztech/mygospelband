import { describe, expect, it } from 'vitest';
import type { Avaliado } from './confianca';
import { etapaSeguinte, exerciciosFracos, tituloDeRefazer } from './refazer';

const a = (nota: number, contestada: Avaliado['contestada'] = null): Avaliado => ({ tipo: 'cordas', nota, entrada: 'tela', confianca: 'alta', contestada });

describe('refazer só o que ficou fraco', () => {
  it('traz os que ficaram abaixo de 70, e o pulado entre eles', () => {
    expect(exerciciosFracos([a(100), a(40), a(70), null], 4)).toEqual([1, 3]);
    expect(exerciciosFracos([a(100)], 2)).toEqual([1]);
  });
  it('quem contestou a nota já passou naquele exercício', () => {
    expect(exerciciosFracos([a(100), a(20, 'nao_ouviu')], 2)).toEqual([]);
  });
  it('com todos fracos, é a aula inteira de novo', () => {
    expect(exerciciosFracos([a(10), a(20)], 2)).toEqual([]);
  });
  it('o botão diz quais', () => {
    expect(tituloDeRefazer([1])).toBe('Refazer só o exercício 2');
    expect(tituloDeRefazer([1, 3])).toBe('Refazer só os exercícios 2 e 4');
    expect(tituloDeRefazer([0, 1, 3])).toBe('Refazer só os exercícios 1, 2 e 4');
  });
  it('segue por eles e termina no resultado', () => {
    expect([1, 3].map((e) => etapaSeguinte(e, 5, [1, 3]))).toEqual([3, 5]);
    expect([0, 4].map((e) => etapaSeguinte(e, 5, null))).toEqual([1, 5]);
  });
});
