import { describe, expect, it } from 'vitest';
import { caminhoDoQr, matrizDoQr } from './qr';

describe('QR code do convite', () => {
  it('monta uma matriz quadrada com os três quadrados de canto', () => {
    const m = matrizDoQr('https://mygospelband.aztech.dev.br/convite/H6N37YK3');
    expect(m.length).toBeGreaterThanOrEqual(21);
    expect(m.every((l) => l.length === m.length)).toBe(true);
    // Canto de cima à esquerda: borda escura de 7 módulos com miolo claro e centro escuro.
    for (let i = 0; i < 7; i++) { expect(m[0][i]).toBe(true); expect(m[i][0]).toBe(true); }
    expect(m[1][1]).toBe(false);
    expect(m[3][3]).toBe(true);
    expect(m[0][m.length - 1]).toBe(true);
    expect(m[m.length - 1][0]).toBe(true);
  });

  it('desenha um quadrado por módulo escuro, com margem de 4', () => {
    const { lado, d } = caminhoDoQr([[true, false], [false, true]]);
    expect(lado).toBe(10);
    expect(d).toBe('M4 4h1v1h-1zM5 5h1v1h-1z');
  });
});
