import { describe, expect, it } from 'vitest';
import { alternarCombinado, emendaNaProxima, temCombinado, textoDaEmenda } from './combinados';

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

  it('diz o que muda na emenda', () => {
    const item = (titulo: string, tom: string | null, bpm: number | null, recado: string | null = null) => ({ titulo, tom, recado, versao: { tom: null, bpm } }) as unknown as Parameters<typeof textoDaEmenda>[0];
    const primeira = item('Um', 'E', 80, 'Emenda na próxima');
    expect(textoDaEmenda(primeira, item('Dois', 'F', 120))).toBe('Emenda em Dois · F: sobe meio tom, de 80 para 120 BPM');
    expect(textoDaEmenda(primeira, item('Dois', null, null))).toBe('Emenda em Dois');
    expect(textoDaEmenda(primeira, undefined)).toBeNull();
    expect(textoDaEmenda(item('Um', 'E', 80), item('Dois', 'F', 120))).toBeNull();
  });
});
