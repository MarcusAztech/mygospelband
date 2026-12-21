import { describe, expect, it } from 'vitest';
import { codificarAvatar, decodificarAvatar, gerarAvatar, LADO } from './avatar-pixel';

const FORMATO_API = /^p1:[0-9A-F]{6}(,[0-9A-F]{6}){0,7}:[0-7.]{256}$/;

function foto(cor: (x: number, y: number) => [number, number, number]) {
  const d = new Uint8ClampedArray(LADO * LADO * 4);
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const [r, g, b] = cor(x, y);
    d.set([r, g, b, 255], (y * LADO + x) * 4);
  }
  return d;
}

describe('avatar em pixel art', () => {
  it('gera no formato que a API aceita, com recorte redondo e contorno', () => {
    // Rosto claro no meio, cabelo escuro em cima, fundo azul.
    const a = gerarAvatar(foto((x, y) => (y < 4 ? [40, 25, 20] : Math.hypot(x - 7.5, y - 8) < 5 ? [230, 180, 150] : [60, 120, 220])));
    expect(a).toMatch(FORMATO_API);
    const d = decodificarAvatar(a)!;
    expect(d.paleta.length).toBeGreaterThanOrEqual(3);
    expect(d.paleta.length).toBeLessThanOrEqual(8);
    expect(d.pixels[0]).toBeNull(); // canto fica transparente
    expect(d.pixels[8 * LADO + 8]).not.toBeNull();
    const contorno = d.paleta.length - 1;
    expect(d.pixels[8 * LADO + 0]).toBe(contorno); // borda esquerda no meio
  });

  it('foto de uma cor só não quebra', () => {
    expect(gerarAvatar(foto(() => [128, 128, 128]))).toMatch(FORMATO_API);
  });

  it('codifica e decodifica ida e volta; recusa formato errado', () => {
    const pixels = Array.from({ length: 256 }, (_, i) => (i % 3 === 0 ? null : i % 2));
    const t = codificarAvatar(['#112233', '#ffeedd'], pixels);
    expect(decodificarAvatar(t)).toEqual({ paleta: ['#112233', '#FFEEDD'], pixels });
    expect(decodificarAvatar('p1:112233:' + '5'.repeat(256))).toBeNull(); // índice fora da paleta
    expect(decodificarAvatar('qualquer coisa')).toBeNull();
    expect(decodificarAvatar(null)).toBeNull();
  });
});
