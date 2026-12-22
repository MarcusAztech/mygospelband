import { describe, expect, it } from 'vitest';
import { comecoSugerido, degrausDaSubida, duracaoDaSubida, pulsoDaSubida, pulsoNoInstante } from './subida';

describe('subir a velocidade aos poucos', () => {
  it('os degraus vão do começo ao alvo, e o último é o alvo mesmo quando a conta não fecha', () => {
    expect(degrausDaSubida(60, 80, 5)).toEqual([60, 65, 70, 75, 80]);
    expect(degrausDaSubida(60, 73, 5)).toEqual([60, 65, 70, 73]);
    expect(degrausDaSubida(80, 80, 5)).toEqual([80]);
    expect(degrausDaSubida(90, 80, 5)).toEqual([90]);
  });
  const subida = { degraus: [60, 120], compassos: 2, pulsos: 4 };
  it('troca de velocidade no primeiro tempo do compasso, sem buraco entre um degrau e outro', () => {
    expect(pulsoDaSubida(subida, 0)).toEqual({ em: 0, degrau: 0, compasso: 1, pulso: 0 });
    expect(pulsoDaSubida(subida, 7)).toEqual({ em: 7, degrau: 0, compasso: 2, pulso: 3 });
    expect(pulsoDaSubida(subida, 8)).toEqual({ em: 8, degrau: 1, compasso: 1, pulso: 0 });
    expect(pulsoDaSubida(subida, 9).em).toBeCloseTo(8.5);
  });
  it('no alvo, continua até a pessoa parar', () => {
    expect(pulsoDaSubida(subida, 8 + 40)).toEqual({ em: 28, degrau: 1, compasso: 11, pulso: 0 });
  });
  it('acha o pulso que está soando, também depois de a tela ficar parada', () => {
    expect(pulsoNoInstante(subida, -0.1)).toBe(-1);
    for (const n of [0, 1, 7, 8, 9, 30]) {
      const { em } = pulsoDaSubida(subida, n);
      expect(pulsoNoInstante(subida, em + 0.01), `${n}`).toBe(n);
      if (n) expect(pulsoNoInstante(subida, em - 0.01), `${n}`).toBe(n - 1);
    }
  });
  it('diz quanto tempo leva para chegar ao alvo', () => {
    expect(duracaoDaSubida(subida)).toBeCloseTo(8);
    expect(duracaoDaSubida({ degraus: [100], compassos: 4, pulsos: 4 })).toBe(0);
  });
  it('sugere começar perto de 60% do alvo, em número redondo e dentro do metrônomo', () => {
    expect(comecoSugerido(100)).toBe(60);
    expect(comecoSugerido(136)).toBe(80);
    expect(comecoSugerido(50)).toBe(40);
  });
});
