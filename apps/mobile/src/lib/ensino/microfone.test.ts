import { describe, expect, it } from 'vitest';
import { detectarFrequencia } from './microfone';

const onda = (f: number, taxa = 48_000, n = 2048, harmonicos = false) =>
  Float32Array.from({ length: n }, (_, i) => {
    const t = i / taxa;
    return 0.3 * Math.sin(2 * Math.PI * f * t) + (harmonicos ? 0.2 * Math.sin(4 * Math.PI * f * t) + 0.1 * Math.sin(6 * Math.PI * f * t) : 0);
  });

describe('detector de altura', () => {
  it.each([130.81, 220, 261.63, 440])('acha %s Hz com menos de 10 cents de erro', (f) => {
    const achada = detectarFrequencia(onda(f, 48_000, 2048, true), 48_000)!;
    expect(Math.abs(1200 * Math.log2(achada / f))).toBeLessThan(10);
  });
  it('silêncio não vira nota', () => {
    expect(detectarFrequencia(new Float32Array(2048), 48_000)).toBeNull();
  });
});
