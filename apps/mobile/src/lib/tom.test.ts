import { describe, expect, it } from 'vitest';
import { mudancaDeTom, passaFacil, passagem, semitons, tomComCapo } from './tom';

describe('mudança de tom', () => {
  it('conta semitons pelo caminho mais curto', () => {
    expect(semitons('G', 'A')).toBe(2);
    expect(semitons('A', 'G')).toBe(-2);
    expect(semitons('Bb', 'A#')).toBe(0);
    expect(semitons('C', 'F#')).toBe(6);
    expect(semitons('F#m', 'Gm')).toBe(1);
  });

  it('não compara maior com menor, nem tom que falta', () => {
    expect(semitons('G', 'Em')).toBeNull();
    expect(semitons(null, 'G')).toBeNull();
    expect(mudancaDeTom('G', 'G')).toBeNull();
  });

  it('sugere o capotraste só quando cabe no braço', () => {
    expect(mudancaDeTom('G', 'A')).toBe('A gravação está em G: 2 semitons acima para chegar em A. No violão, capotraste na casa 2 com os acordes de G.');
    expect(mudancaDeTom('A', 'G')).toBe('A gravação está em A: 2 semitons abaixo para chegar em G.');
    expect(mudancaDeTom('C', 'B')).toContain('1 semitom abaixo');
  });

  it('diz o tom dos acordes que a mão faz com o capotraste', () => {
    expect([0, 2, 5].map((casa) => tomComCapo('A', casa))).toEqual(['A', 'G', 'E']);
    expect(tomComCapo('Gm', 3)).toBe('Em');
    expect(tomComCapo(null, 2)).toBeNull();
  });

  it('diz como soa a passagem de uma música para a outra', () => {
    expect(passagem('G', 'G')).toBe('mesmo tom');
    expect(passagem('G', 'Em')).toBe('tom relativo, as mesmas notas');
    expect([['G', 'D'], ['G', 'C'], ['D', 'Em']].map(([a, b]) => passagem(a!, b!))).toEqual(Array(3).fill('tom vizinho, passa fácil'));
    expect([['G', 'A'], ['A', 'Ab'], ['Em', 'Gm'], ['C', 'Fm']].map(([a, b]) => passagem(a!, b!)))
      .toEqual(['sobe 1 tom', 'desce meio tom', 'sobe 3 semitons', 'muda bastante de tom']);
    expect([passagem('G', null), passagem('', 'G'), passagem('Cb', 'G')]).toEqual([null, null, null]);
  });

  it('sabe quando uma música emenda na outra', () => {
    expect([['G', 'G'], ['G', 'Em'], ['G', 'D'], ['G', 'C'], ['D', 'Em']].every(([a, b]) => passaFacil(a!, b!))).toBe(true);
    expect([['G', 'A'], ['A', 'Ab'], ['Em', 'Gm']].some(([a, b]) => passaFacil(a!, b!))).toBe(false);
    expect([passaFacil('G', null), passaFacil('', '')]).toEqual([false, false]);
  });
});
