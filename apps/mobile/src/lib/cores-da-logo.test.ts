import { describe, expect, it } from 'vitest';
import { contraste, variacoesDestaque } from './cor';
import { coresDosPixels } from './cores-da-logo';

const pixels = (lista: [number, number, number, number, number][]) => {
  const total = lista.reduce((s, p) => s + p[4], 0);
  const d = new Uint8ClampedArray(total * 4);
  let i = 0;
  for (const [r, g, b, a, n] of lista) for (let k = 0; k < n; k++) { d.set([r, g, b, a], i); i += 4; }
  return d;
};

describe('cores da logo', () => {
  it('pega a cor mais presente e ignora branco, preto, cinza e transparente', () => {
    const d = pixels([[255, 255, 255, 255, 500], [0, 0, 0, 255, 300], [128, 128, 128, 255, 300], [200, 30, 60, 0, 900],
      [163, 38, 75, 255, 200], [30, 111, 209, 255, 80]]);
    expect(coresDosPixels(d)).toEqual(['#A3264B', '#1E6FD1']);
  });
});

describe('cor de destaque', () => {
  it('escurece cor clara demais até o texto branco ficar legível', () => {
    const { primaria } = variacoesDestaque('#F2D544', 'claro');
    expect(contraste(primaria, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
  it('mantém a cor da marca, que já tem contraste', () => {
    expect(variacoesDestaque('#4B42DB', 'claro').primaria).toBe('#4B42DB');
  });
});
