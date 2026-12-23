import type { NotaDoSolo } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { notaEm, posicoesDaMao, quadroDaMao } from './mao';

const nota = (em: number, casa: number, dedo: number, extra: Partial<NotaDoSolo> = {}): NotaDoSolo => ({ em, dura: 1, corda: 2, casa, dedo, tecnica: 'palheta', sobe: 0, vibrato: false, ...extra });
const notas = [nota(0, 5, 1), nota(1, 7, 3, { corda: 1, sobe: 2 }), nota(2, 14, 0, { tecnica: 'tapping' }), nota(4, 12, 1)];
const pos = posicoesDaMao(notas);
const em = (p: number) => quadroDaMao(notas, pos, p, 0.5);

describe('a mão no braço', () => {
  it('acha a nota de cada instante', () => {
    expect([-1, 0, 0.99, 1, 3.5, 9].map((p) => notaEm(notas, p))).toEqual([-1, 0, 0, 1, 2, 3]);
  });
  it('na hora da nota, o dedo certo aperta a casa certa', () => {
    expect(em(0).dedos[0]).toMatchObject({ casa: 5, corda: 2, altura: 0 });
    expect(em(1).dedos[2]).toMatchObject({ casa: 7, corda: 1, altura: 0 });
    expect(em(1).dedos.filter((d) => d.altura === 0)).toHaveLength(1);
  });
  it('a mão não muda de posição por causa do tapping, e chega antes da próxima', () => {
    expect(pos).toEqual([5, 5, 5, 12]);
    expect(em(3).posicao).toBe(5);
    expect(em(3.9).posicao).toBeGreaterThan(5);
    expect(em(4).posicao).toBe(12);
  });
  it('o tapping desce na hora e fica no alto fora dela', () => {
    expect(em(2).tapping).toMatchObject({ casa: 14, altura: 0 });
    expect(em(0.3).tapping.altura).toBe(1);
  });
  it('o bend estica a corda aos poucos', () => {
    expect(em(1).esticada).toBe(0);
    expect(em(1.6).esticada).toBeCloseTo(2);
    expect(em(0.5).esticada).toBe(0);
  });
  it('anda sem pular: entre dois quadros vizinhos o dedo se move pouco', () => {
    for (let p = -0.5; p < 5; p += 0.01) for (let d = 0; d < 4; d++) {
      const a = em(p), b = em(p + 0.01);
      if (a.nota !== b.nota) continue;
      expect(Math.abs(a.dedos[d]!.casa - b.dedos[d]!.casa)).toBeLessThan(1);
    }
  });
});
