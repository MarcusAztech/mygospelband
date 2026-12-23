import { describe, expect, it } from 'vitest';
import { desenhoDoCanto, type LeituraDoCanto } from './desenho-do-canto';

const quadro = { largura: 210, altura: 100 };
const janelas = [{ indice: 0, de: 1, ate: 3 }, { indice: 1, de: 5, ate: 7 }];
const leituras = (de: number, ate: number, cents: number): LeituraDoCanto[] =>
  Array.from({ length: Math.round((ate - de) / 0.02) }, (_, i) => ({ t: de + i * 0.02, cents }));

describe('desenhoDoCanto', () => {
  it('põe uma caixa para cada nota, sem o tempo de escutar entre elas', () => {
    const { caixas } = desenhoDoCanto([60, 64], janelas, [[], []], 50, quadro);
    expect(caixas).toHaveLength(2);
    expect(caixas[0]!.x).toBe(0);
    expect(caixas[1]!.x + caixas[1]!.largura).toBeCloseTo(210);
    expect(caixas[1]!.x - caixas[0]!.largura).toBeLessThan(15);
    // Mais aguda fica mais alta, e a caixa tem o tamanho do que vale como certo.
    expect(caixas[1]!.y).toBeLessThan(caixas[0]!.y);
    expect(caixas[0]!.altura).toBeCloseTo(100 / 8);
  });

  it('a voz no lugar passa no meio da caixa, e a baixa fica embaixo dela', () => {
    const { caixas, tracos } = desenhoDoCanto([60, 64], janelas, [leituras(1, 3, 0), leituras(5, 7, -100)], 50, quadro);
    expect(tracos).toHaveLength(2);
    expect(tracos[0]![0]!.y).toBeCloseTo(caixas[0]!.y + caixas[0]!.altura / 2);
    expect(tracos[0]![0]!.x).toBeCloseTo(0);
    expect(tracos[1]![0]!.x).toBeCloseTo(caixas[1]!.x);
    expect(tracos[1]![0]!.y).toBeGreaterThan(caixas[1]!.y + caixas[1]!.altura);
  });

  it('quebra a linha no silêncio, tira o salto solto e não sai do quadro', () => {
    const cantou = [...leituras(1, 1.6, 0), ...leituras(2.2, 3, 0)];
    cantou[10] = { ...cantou[10]!, cents: 500 };
    const { tracos } = desenhoDoCanto([60, 64], janelas, [cantou, leituras(5, 7, -590)], 50, quadro);
    expect(tracos).toHaveLength(3);
    expect(new Set(tracos[0]!.map((p) => p.y)).size).toBe(1);
    for (const p of tracos.flat()) { expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(100); }
  });

  it('longe demais da nota, a volta da oitava não vira um risco de cima a baixo', () => {
    // 5,8 semitons acima e 6,2 acima: a segunda é lida como 5,8 abaixo.
    const vaivem = leituras(1, 3, 580).map((l, i) => (Math.floor(i / 20) % 2 ? { ...l, cents: -580 } : l));
    const { tracos } = desenhoDoCanto([60, 64], janelas, [vaivem, []], 50, quadro);
    expect(tracos.length).toBeGreaterThan(1);
    for (const t of tracos) expect(new Set(t.map((p) => p.y)).size).toBe(1);
  });
});
