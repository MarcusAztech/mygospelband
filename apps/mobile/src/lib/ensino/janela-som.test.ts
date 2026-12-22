import { describe, expect, it } from 'vitest';
import { JanelaDeSom, RelogioDoMicrofone } from './janela-som';

describe('microfone do celular', () => {
  it('a janela guarda os pontos mais novos, em ordem', () => {
    const j = new JanelaDeSom(4);
    j.juntar(Float32Array.of(1, 2, 3));
    j.juntar(Float32Array.of(4, 5));
    expect([...j.buf]).toEqual([2, 3, 4, 5]);
    j.juntar(Float32Array.of(6, 7, 8, 9, 10));
    expect([...j.buf]).toEqual([7, 8, 9, 10]);
  });

  it('pedaço que esperou na fila fica com a hora em que soou', () => {
    const r = new RelogioDoMicrofone();
    expect(r.hora(0.02, 1020)).toEqual({ t: 1020, velho: false });
    const atrasado = r.hora(0.04, 1100);
    expect(atrasado.t).toBeCloseTo(1040);
    expect(atrasado.velho).toBe(false);
    expect(r.hora(0.06, 1300).velho).toBe(true);
  });

  it('depois de uma pausa, volta a valer em até dois segundos', () => {
    const r = new RelogioDoMicrofone();
    for (let i = 1; i <= 100; i++) r.hora(i * 0.02, i * 20);
    // Cinco segundos parado: o microfone não contou esse tempo.
    let ultima = { t: 0, velho: true };
    for (let i = 101; i <= 210; i++) ultima = r.hora(i * 0.02, i * 20 + 5000);
    expect(ultima.velho).toBe(false);
    expect(ultima.t).toBeCloseTo(210 * 20 + 5000);
  });
});
