import { describe, expect, it } from 'vitest';
import { acertou, conferirTom, notaDoTom, somDaConferencia } from './achar-tom';

const sol = { tonica: 7, menor: false, tomFalado: 'Sol maior' };
const lam = { tonica: 9, menor: true, tomFalado: 'Lá menor' };
const maior = (tonica: number) => ({ tonica, menor: false }), menor = (tonica: number) => ({ tonica, menor: true });

describe('achar o tom', () => {
  it('só acerta com a nota e o modo certos', () => {
    expect(acertou(sol, maior(7))).toBe(true);
    expect(acertou(sol, maior(2))).toBe(false);
    expect(acertou(lam, maior(9))).toBe(false);
    expect(acertou(lam, menor(9))).toBe(true);
  });
  it('explica o engano pelo que ele tem em comum com o tom certo', () => {
    expect(conferirTom(sol, maior(7))).toContain('Isso! É Sol maior');
    expect(conferirTom(sol, maior(2))).toMatch(/Era Sol maior.*quinta/);
    expect(conferirTom(sol, maior(0))).toMatch(/Era Sol maior.*quarta/);
    expect(conferirTom(sol, menor(4))).toMatch(/Era Sol maior.*mesmos acordes/);
    expect(conferirTom(lam, maior(0))).toMatch(/Era Lá menor.*mesmos acordes/);
    expect(conferirTom(lam, maior(9))).toMatch(/nota está certa.*terça/i);
    expect(conferirTom(sol, maior(1))).toMatch(/Era Sol maior/);
  });
  it('sem perguntar o modo, a nota do relativo também é explicada', () => {
    expect(conferirTom(sol, maior(4))).toMatch(/Mi menor/);
  });
  it('a nota é a parte de acertos', () => {
    expect(notaDoTom([true, true, false, true, true, true])).toBe(83);
    expect(notaDoTom([])).toBe(0);
  });
  it('para comparar, toca a melodia e depois o acorde do tom, sem um por cima do outro', () => {
    const melodia = [{ nota: 67, em: 0, dura: 1 }, { nota: 69, em: 1, dura: 2 }];
    const sons = somDaConferencia(melodia, maior(7));
    expect(sons.slice(0, 2)).toEqual(melodia);
    expect(sons.slice(2).map((s) => s.nota % 12).sort((a, b) => a - b)).toEqual([2, 7, 7, 11]);
    for (const s of sons.slice(2)) expect(s.em).toBeGreaterThanOrEqual(3);
    expect(somDaConferencia(melodia, menor(9)).slice(2).map((s) => s.nota % 12).sort((a, b) => a - b)).toEqual([0, 4, 9, 9]);
  });
});
