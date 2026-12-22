import { partesDoAndamento } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { fileirasDaParte } from './lugar-na-cifra';

const cifra = '[Verso]\nlinha um\nlinha dois\n\n[Coro 2x]\nrefrão um\n\n[Verso]\nlinha três\n\n[Refrão]';
const partes = partesDoAndamento([{ parte: 'Introdução', vezes: 1 }, { parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 2 }, { parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 1 }, { parte: 'Verso', vezes: 1 }]);
const em = (i: number) => fileirasDaParte(cifra, partes, i);

describe('onde a banda está na cifra', () => {
  it('acha cada vez da parte, mesmo com outro nome', () => {
    expect(em(1)).toEqual([1, 2]);
    expect(em(2)).toEqual([5]);
    expect(em(3)).toEqual([5]);
    expect(em(4)).toEqual([8]);
  });
  it('parte repetida sem letra, ou que a cifra não repetiu, volta para a última escrita', () => {
    expect(em(5)).toEqual([5]);
    expect(em(6)).toEqual([8]);
  });
  it('sem a parte na cifra, não aponta nada', () => {
    expect(em(0)).toBeNull();
    expect(fileirasDaParte('só letra', partes, 1)).toBeNull();
  });
});
