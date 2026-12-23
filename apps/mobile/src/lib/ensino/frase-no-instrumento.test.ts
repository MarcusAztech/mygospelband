import { expect, it } from 'vitest';
import { notaDaCorda } from './avaliacao';
import { quadroDaFrase } from './frase-no-instrumento';

const frase = (...midis: number[]) => midis.map((midi) => ({ midi }));

it('no teclado, as próprias teclas, uma por vez', () => {
  const q = quadroDaFrase(frase(64, 60, 62), 'teclado')!;
  expect(q.desenho).toEqual({ tipo: 'teclas', notas: [60, 62, 64] });
  expect(q.sons.map((s) => 'nota' in s && s.nota)).toEqual([64, 60, 62]);
});

it('no violão, na altura que soou, perto da ponta do braço quando dá', () => {
  expect(quadroDaFrase(frase(64, 60, 62), 'cordas')!.onde).toEqual([{ corda: 1, casa: 0 }, { corda: 2, casa: 1 }, { corda: 2, casa: 3 }]);
});

it('no contrabaixo, desce oitavas inteiras e mantém o caminho', () => {
  const { onde } = quadroDaFrase(frase(64, 60, 62), 'baixo')!;
  const alturas = onde!.map((p) => notaDaCorda([28, 33, 38, 43], p.corda, p.casa));
  expect((64 - alturas[0]!) % 12).toBe(0);
  expect(alturas.map((a) => a - alturas[0]!)).toEqual([0, -4, -2]);
});

it('no contrabaixo, a oitava é a que deixa a mão perto da ponta', () => {
  expect(quadroDaFrase(frase(62, 64, 66), 'baixo')!.onde).toEqual([{ corda: 2, casa: 0 }, { corda: 2, casa: 2 }, { corda: 2, casa: 4 }]);
});

it('qualquer frase de até uma oitava cabe sem a mão andar, e o som é o do lugar desenhado', () => {
  for (const [entrada, afinacao] of [['cordas', [40, 45, 50, 55, 59, 64]], ['baixo', [28, 33, 38, 43]]] as const) for (let base = 55; base <= 72; base++) for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) {
    if (Math.abs(a - b) > 12) continue;
    const q = quadroDaFrase(frase(base, base + a, base + b), entrada);
    expect([entrada, base, a, b, !!q]).toEqual([entrada, base, a, b, true]);
    const presas = q!.onde!.map((p) => p.casa).filter(Boolean);
    if (presas.length) expect(Math.max(...presas) - Math.min(...presas)).toBeLessThanOrEqual(4);
    expect(q!.sons.map((s) => 'nota' in s && s.nota)).toEqual(q!.onde!.map((p) => notaDaCorda([...afinacao], p.corda, p.casa)));
  }
});
