import { describe, expect, it } from 'vitest';
import { somar } from './mistura';

const CABECA = 44;
const wav = (amostras: number[], marca = 7) => {
  const b = new ArrayBuffer(CABECA + amostras.length * 2);
  new Uint8Array(b).fill(marca, 0, CABECA);
  new Int16Array(b, CABECA).set(amostras);
  return b;
};
const som = (b: ArrayBuffer) => [...new Int16Array(b, CABECA)];

describe('somar as faixas separadas', () => {
  it('soma ponto a ponto e guarda o cabeçalho', () => {
    const r = somar([wav([100, -200, 0]), wav([1, 2, 3]), wav([10, 10, 10])]);
    expect(som(r)).toEqual([111, -188, 13]);
    expect([...new Uint8Array(r, 0, CABECA)]).toEqual(Array(CABECA).fill(7));
  });
  it('não estoura quando todas tocam forte', () => {
    expect(som(somar([wav([30000, -30000]), wav([30000, -30000])]))).toEqual([32767, -32768]);
  });
  it('não mexe nas faixas de quem chamou', () => {
    const a = wav([5]);
    somar([a, wav([6])]);
    expect(som(a)).toEqual([5]);
  });
});
