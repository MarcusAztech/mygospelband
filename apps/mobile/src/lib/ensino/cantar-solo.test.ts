import { expect, it } from 'vitest';
import { fraseParaCantar } from './cantar-solo';
import { soloNoInstrumento } from './solo-no-instrumento';

const frase = (notas: number[]) => soloNoInstrumento(notas.map((nota, i) => ({ nota, em: 10 + i * 0.3, dura: 0.25 })), 'teclado')!.frases[0]!;

it('canta as mesmas notas, na região em que o app escreve para voz', () => {
  const ex = fraseParaCantar(frase([76, 79, 81, 79]));
  expect(ex.notas.map((n) => n - ex.notas[0]!)).toEqual([0, 3, 5, 3]);
  expect((76 - ex.notas[0]!) % 12).toBe(0);
  expect(Math.min(...ex.notas)).toBeGreaterThanOrEqual(45);
  expect(Math.max(...ex.notas)).toBeLessThanOrEqual(62);
});
it('a grave sobe, e a que já está na região fica', () => {
  expect(fraseParaCantar(frase([31, 33, 35])).notas).toEqual([55, 57, 59]);
  expect(fraseParaCantar(frase([50, 52, 55])).notas).toEqual([50, 52, 55]);
});
it('ouve a frase inteira antes e canta devagar, uma nota por vez', () => {
  expect(fraseParaCantar(frase([50, 52]))).toMatchObject({ tipo: 'cantar', referencia: 'frase', segundosPorNota: 1 });
});
