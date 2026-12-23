import { describe, expect, it } from 'vitest';
import { linhaDoBaixo, type Nota } from '../src/notas.js';
import { HZ } from './ajuda.js';

/** Uma corda grave que soa em cada `ataques` e vai sumindo devagar. */
function corda(ataques: number[], segundos: number): Float32Array {
  return Float32Array.from({ length: segundos * HZ }, (_, i) => {
    const t = i / HZ;
    const de = ataques.filter((a) => a <= t).at(-1);
    return de === undefined ? 0 : 0.3 * Math.sin(2 * Math.PI * 55 * t) * Math.exp(-3 * (t - de));
  });
}
const nota = (em: number, dura: number, altura = 33): Nota => ({ nota: altura, em, dura, certeza: 0.8 });

describe('a linha do baixo', () => {
  it('a nota que continua soando não conta de novo', () => {
    const linha = linhaDoBaixo([nota(0.5, 0.2), nota(0.72, 0.6)], corda([0.5], 2));
    expect(linha.map((n) => n.em)).toEqual([0.5]);
    expect(linha[0]!.dura).toBeCloseTo(0.82);
  });
  it('a mesma nota tocada de novo conta', () => {
    expect(linhaDoBaixo([nota(0.5, 0.3), nota(0.8, 0.6)], corda([0.5, 0.8], 2)).map((n) => n.em)).toEqual([0.5, 0.8]);
  });
  it('outra altura, ou depois de um silêncio, é outra nota', () => {
    expect(linhaDoBaixo([nota(0.5, 0.2), nota(0.72, 0.6, 35)], corda([0.5], 2))).toHaveLength(2);
    expect(linhaDoBaixo([nota(0.5, 0.2), nota(1.5, 0.3)], corda([0.5], 2))).toHaveLength(2);
  });
});
