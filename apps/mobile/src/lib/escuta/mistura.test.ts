import { describe, expect, it } from 'vitest';
import { comClique, somar, temposDaMusica } from './mistura';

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

describe('o clique por cima da gravação', () => {
  it('acha cada tempo dentro dos compassos, mesmo quando a banda acelera', () => {
    expect(temposDaMusica([{ em: 1, ate: 3 }, { em: 3, ate: 4 }, { em: 4, ate: 5 }], 4).slice(0, 8)).toEqual([
      { em: 1, forte: true }, { em: 1.5, forte: false }, { em: 2, forte: false }, { em: 2.5, forte: false },
      { em: 3, forte: true }, { em: 3.25, forte: false }, { em: 3.5, forte: false }, { em: 3.75, forte: false },
    ]);
  });
  it('o pedaço de compasso antes do primeiro 1 e o do fim só têm os tempos que cabem neles', () => {
    const t = temposDaMusica([{ em: 0, ate: 1 }, { em: 1, ate: 3 }, { em: 3, ate: 5 }, { em: 5, ate: 5.5 }], 4);
    expect(t.slice(0, 3)).toEqual([{ em: 0, forte: false }, { em: 0.5, forte: false }, { em: 1, forte: true }]);
    expect(t.slice(-2)).toEqual([{ em: 4.5, forte: false }, { em: 5, forte: true }]);
  });
  it('soa só nos tempos, mais forte no primeiro, sem mexer em quem chamou', () => {
    const base = wav(Array(1000).fill(0));
    const s = som(comClique(base, [{ em: 0.1, forte: true }, { em: 0.5, forte: false }], 1000));
    const pico = (de: number, ate: number) => Math.max(...s.slice(de, ate).map(Math.abs));
    expect(pico(0, 100)).toBe(0);
    expect(pico(100, 140)).toBeGreaterThan(pico(500, 540));
    expect(pico(500, 540)).toBeGreaterThan(1000);
    expect(pico(200, 500)).toBe(0);
    expect(som(base).every((x) => x === 0)).toBe(true);
  });
  it('abaixa a música para o clique caber, e ignora tempo depois do fim', () => {
    const s = som(comClique(wav(Array(100).fill(30000)), [{ em: 9, forte: true }], 1000));
    expect(s[50]).toBeLessThan(25000);
    expect(s).toHaveLength(100);
  });
});
