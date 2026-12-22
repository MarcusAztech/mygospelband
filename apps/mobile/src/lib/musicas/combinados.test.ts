import { describe, expect, it } from 'vitest';
import { alternarCombinado, emendaNaProxima, temCombinado } from './combinados';

describe('combinados do repertório', () => {
  it('põe e tira sem mexer no que foi escrito', () => {
    const com = alternarCombinado('Ana puxa', 'Emenda na próxima', 200);
    expect(com).toBe('Ana puxa · Emenda na próxima');
    expect(temCombinado('emenda na proxima', 'Emenda na próxima')).toBe(true);
    expect(alternarCombinado(com, 'Emenda na próxima', 200)).toBe('Ana puxa');
    expect(alternarCombinado('', 'Termina baixinho', 200)).toBe('Termina baixinho');
    expect(alternarCombinado('Ana puxa', 'Termina baixinho', 12)).toBe('Ana puxa');
  });

  it('entende a emenda escrita de outro jeito', () => {
    expect(['Emenda na próxima', 'já emendar com a ponte', 'Não emendar', 'Começa só com voz', null].map(emendaNaProxima)).toEqual([true, true, false, false, false]);
  });
});
