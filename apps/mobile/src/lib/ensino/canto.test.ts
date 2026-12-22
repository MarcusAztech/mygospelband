import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { avaliarCanto } from './avaliacao';
import { roteiroCanto } from './canto';

type Cantar = Extract<Exercicio, { tipo: 'cantar' }>;
const ex = (p: Partial<Cantar>): Cantar =>
  ({ id: 'a', tipo: 'cantar', instrucao: '', notas: [48, 50], toleranciaCents: 40, segundosPorNota: 1, ...p });

describe('roteiro do canto', () => {
  it('sem indicação, toca cada nota antes de cantar e fica em silêncio enquanto escuta', () => {
    const r = roteiroCanto(ex({}));
    expect(r.sons.map((s) => s.nota)).toEqual([48, 50]);
    expect(r.janelas.map((j) => j.indice)).toEqual([0, 1]);
    for (const j of r.janelas) {
      expect(j.ate - j.de).toBeCloseTo(1);
      expect(r.sons.some((s) => s.em < j.ate && s.em + s.dura > j.de)).toBe(false);
    }
  });

  it('frase: ouve tudo primeiro e canta depois, sem ajuda', () => {
    const r = roteiroCanto(ex({ notas: [48, 50, 52], referencia: 'frase' }));
    expect(r.sons.map((s) => s.nota)).toEqual([48, 50, 52]);
    const fimDosSons = Math.max(...r.sons.map((s) => s.em + s.dura));
    expect(r.janelas).toHaveLength(3);
    expect(r.janelas[0]!.de).toBeGreaterThan(fimDosSons);
  });

  it('em coro: as outras vozes soam baixo antes e durante a janela, e a nota da pessoa nunca toca', () => {
    const r = roteiroCanto(ex({ notas: [60, 62], referencia: 'nenhuma' }), 0, [[48, 55, 64], [50, 57, 65]]);
    expect(r.sons.map((s) => s.nota)).toEqual([48, 55, 64, 50, 57, 65]);
    expect(r.sons.every((s) => s.volume! < 0.2)).toBe(true);
    r.janelas.forEach((j, i) => {
      for (const s of r.sons.slice(i * 3, i * 3 + 3)) {
        expect(j.de - s.em).toBeGreaterThan(1);
        expect(s.em + s.dura).toBeCloseTo(j.ate);
      }
    });
  });

  it('segunda voz: a melodia soa durante toda a janela de canto', () => {
    const r = roteiroCanto(ex({ notas: [52, 53], melodia: [48, 50] }));
    r.janelas.forEach((j, i) => {
      const melodia = r.sons.find((s) => s.nota === [48, 50][i] && s.em <= j.de && s.em + s.dura >= j.ate);
      expect(melodia).toBeDefined();
    });
    expect(r.sons.map((s) => s.nota)).toContain(52);
  });

  it('sem referência, a nota a cantar nunca é tocada', () => {
    const r = roteiroCanto(ex({ notas: [52, 53], melodia: [48, 50], referencia: 'nenhuma' }));
    expect(new Set(r.sons.map((s) => s.nota))).toEqual(new Set([48, 50]));
  });

  it('com a casa, toca só o acorde do tom e a frase inteira é cantada em silêncio', () => {
    const r = roteiroCanto(ex({ notas: [52, 55, 48] }), 12, undefined, [48, 52, 55]);
    expect(new Set(r.sons.map((s) => s.nota))).toEqual(new Set([60, 64, 67]));
    // O 1 vem primeiro, sozinho, e o acorde fecha.
    expect(r.sons[0]).toMatchObject({ nota: 60, em: 0 });
    expect(r.sons.slice(-3).map((s) => s.em)).toEqual([r.sons.at(-1)!.em, r.sons.at(-1)!.em, r.sons.at(-1)!.em]);
    const calou = Math.max(...r.sons.map((s) => s.em + s.dura));
    expect(r.janelas.map((j) => j.indice)).toEqual([0, 1, 2]);
    expect(r.janelas[0]!.de).toBeGreaterThan(calou + 0.5);
    expect(r.janelas[1]!.de - r.janelas[0]!.ate).toBeCloseTo(0.25);
  });

  it('voz aguda ouve tudo uma oitava acima', () => {
    expect(roteiroCanto(ex({ melodia: [45, 47] }), 12).sons.map((s) => s.nota).sort()).toEqual([57, 59, 60, 62]);
  });
});

describe('segunda voz puxada pela melodia', () => {
  it('avisa quando a pessoa cantou a melodia em vez da terça', () => {
    // Alvo Mi, melodia Dó: cantar Dó fica 400 cents abaixo.
    const r = avaliarCanto([[-400, -395, -402, 5]], 40, [-400]);
    expect(r.nota).toBe(25);
    expect(r.retorno).toContain('melodia');
  });
  it('sem melodia, a mesma leitura é só voz baixa', () => {
    expect(avaliarCanto([[-400, -395, -402, 5]], 40).retorno).toContain('abaixo');
  });
});
