import { describe, expect, it } from 'vitest';
import { conferirCorda, conferirForma } from './cordas-modulo';

const VIOLAO = [40, 45, 50, 55, 59, 64];

describe('nota no braço', () => {
  it('a mesma nota em outra corda avisa, sem descontar', () => {
    expect(conferirCorda(VIOLAO, { corda: 5, casa: 0 }, 5, 45)).toEqual({ aviso: null, errada: null });
    expect(conferirCorda(VIOLAO, { corda: 5, casa: 0 }, 6, 45)).toMatchObject({ aviso: expect.stringContaining('5ª corda'), errada: null });
  });
  it('nota errada desconta', () => {
    expect(conferirCorda(VIOLAO, { corda: 5, casa: 0 }, 5, 46).errada).toBe(46);
  });
  it('no baixo a 1ª corda é o Sol', () => {
    expect(conferirCorda([28, 33, 38, 43], { corda: 1, casa: 2 }, 1, 45)).toEqual({ aviso: null, errada: null });
  });
});

describe('forma do acorde', () => {
  const RE = [null, null, 0, 2, 3, 2];
  const re = [[4, 50], [3, 57], [2, 62], [1, 66]] as [number, number][];
  const conferir = (soaram: [number, number][]) => conferirForma(VIOLAO, RE, new Map(soaram));
  it('certo', () => { expect(conferir(re)).toEqual({ aviso: null, errada: null }); });
  it('diz qual corda não soou', () => {
    expect(conferir(re.slice(0, 3))).toMatchObject({ aviso: expect.stringContaining('A 1ª corda não soou'), errada: null });
    expect(conferir(re.slice(0, 2)).aviso).toContain('2ª, 1ª');
  });
  it('diz qual corda saiu errada, e desconta', () => {
    expect(conferir([...re.slice(0, 3), [1, 64]])).toEqual({ aviso: 'A 1ª corda soou Mi. Aqui ela é Fá#.', errada: 64 });
  });
  it('corda que não entra só pede para tocar de novo', () => {
    expect(conferir([[6, 40], ...re])).toMatchObject({ aviso: expect.stringContaining('6ª corda não entra'), errada: null });
  });
});
