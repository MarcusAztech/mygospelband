import { describe, expect, it } from 'vitest';
import { ehPreta, fileirasDe } from './teclas';

const brancas = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => de + i).filter((n) => !ehPreta(n)).length;

describe('fileiras do tecladinho', () => {
  it('cabendo com tecla larga, é uma fileira só, de um Dó até uma oitava acima', () => {
    expect(fileirasDe([60, 64, 67], 320)).toEqual([{ de: 60, ate: 72 }]);
  });

  it('em tela larga, duas mãos ficam numa fileira só', () => {
    expect(fileirasDe([48, 72, 76, 79], 800)).toHaveLength(1);
  });

  it('no celular, duas mãos viram uma fileira por oitava, a mais aguda em cima', () => {
    expect(fileirasDe([48, 72, 76, 79], 320)).toEqual([{ de: 72, ate: 83 }, { de: 48, ate: 59 }]);
  });

  it('toda nota do exercício tem a sua tecla, com pelo menos 30 px nas brancas', () => {
    for (const notas of [[36, 60, 64, 67], [55, 59, 62, 65, 69], [59, 60], [36, 84], [48, 71]]) {
      const f = fileirasDe(notas, 310);
      for (const n of notas) expect(f.filter((x) => n >= x.de && n <= x.ate), `${notas}: ${n}`).toHaveLength(1);
      for (const x of f) expect(310 / brancas(x.de, x.ate)).toBeGreaterThanOrEqual(30);
    }
  });
});
