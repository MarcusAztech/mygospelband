import { describe, expect, it } from 'vitest';
import { desenhoDoTempo, fraseDoCaminho, porCompasso, toquesDosGolpes, type ToqueNoTempo } from './desenho-do-tempo';

const toques = (desvios: (number | null)[]): ToqueNoTempo[] => desvios.map((desvio, tempo) => ({ tempo, desvio }));

describe('desenhoDoTempo', () => {
  const quadro = { largura: 100, altura: 100 };
  it('adiantado fica acima do meio, atrasado abaixo, na ordem do tempo', () => {
    const { pontos, faixa } = desenhoDoTempo([{ tempo: 2, desvio: 75 }, { tempo: 0, desvio: -75 }, { tempo: 1, desvio: 0 }], quadro);
    expect(pontos.map((p) => p.y)).toEqual([25, 50, 75]);
    expect(pontos[0]!.x).toBeLessThan(pontos[1]!.x);
    expect(pontos.map((p) => p.certo)).toEqual([false, true, false]);
    // A faixa do meio é a mesma folga que a nota dá.
    expect(faixa.y + faixa.altura / 2).toBeCloseTo(50);
  });

  it('quem faltou não vira ponto, e o muito torto fica na beira', () => {
    const { pontos } = desenhoDoTempo(toques([0, null, 400]), quadro);
    expect(pontos).toHaveLength(2);
    expect(pontos[1]!.y).toBe(100);
  });
});

describe('onde a pessoa ficou sozinha', () => {
  it('junta os tempos seguidos numa sombra só, de meio em meio tempo', () => {
    const seis = toques([0, 0, 0, null, 0, 0]).map((t) => ({ ...t, sozinho: [2, 3, 5].includes(t.tempo) }));
    const { sombras } = desenhoDoTempo(seis, { largura: 100, altura: 100 });
    expect(sombras).toHaveLength(2);
    expect(sombras[0]!.x).toBeCloseTo(30);
    expect(sombras[0]!.largura).toBeCloseTo(40);
    expect(sombras[1]!.x).toBeCloseTo(90);
    expect(desenhoDoTempo(toques([0, 0]), { largura: 100, altura: 100 }).sombras).toEqual([]);
  });
});

describe('porCompasso', () => {
  it('junta os toques de cada compasso no do meio deles', () => {
    const quatro = toques([10, 20, 90, 20, -50, -60, null, -70, null, null, null, null]);
    expect(porCompasso(quatro, 4)).toEqual([{ tempo: 0, desvio: 20 }, { tempo: 1, desvio: -60 }, { tempo: 2, desvio: null }]);
  });
});

describe('fraseDoCaminho', () => {
  it('percebe quem acelera e quem vai ficando para trás', () => {
    expect(fraseDoCaminho(toques([0, 5, -5, -20, -30, -40, -60, -65, -70]))).toMatch(/correndo/);
    expect(fraseDoCaminho(toques([-10, 0, 0, 20, 30, 30, 60, 60, 70]))).toMatch(/para trás/);
  });

  it('ordena pelo tempo antes de comparar', () => {
    expect(fraseDoCaminho(toques([0, 5, -5, -20, -30, -40, -60, -65, -70]).reverse())).toMatch(/correndo/);
  });

  it('cala quando não mudou ou quando há pouco toque', () => {
    expect(fraseDoCaminho(toques([50, 55, 45, 50, 52, 48, 50, 51, 49]))).toBeNull();
    expect(fraseDoCaminho(toques([0, -40, -80]))).toBeNull();
    expect(fraseDoCaminho(toques([0, null, null, null, null, null, null, null, -80]))).toBeNull();
  });
});

describe('toquesDosGolpes', () => {
  it('põe cada erro no lugar do seu golpe, mesmo com notas de tamanhos diferentes', () => {
    expect(toquesDosGolpes([{ tempo: 0 }, { tempo: 1.5 }, { tempo: 4 }], [10, null, -30])).toEqual([
      { tempo: 0, desvio: 10 }, { tempo: 1.5, desvio: null }, { tempo: 4, desvio: -30 }]);
  });
});
