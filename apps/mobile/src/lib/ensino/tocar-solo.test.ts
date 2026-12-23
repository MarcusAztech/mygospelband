import { describe, expect, it } from 'vitest';
import { nomeNota } from './avaliacao';
import { COMECO } from './ler-notas';
import { dicaDoSolo, responderSolo, resultadoDoSolo } from './tocar-solo';

const tocar = (alvos: number[], tocadas: number[]) => tocadas.reduce((e, n) => responderSolo(e, n, alvos), COMECO);

describe('tocar a frase do solo', () => {
  it('cada nota certa leva à seguinte, em qualquer oitava', () => {
    expect(tocar([64, 67, 69], [64, 55, 81])).toMatchObject({ em: 3, deprimeira: [true, true, true] });
  });
  it('a errada fica no lugar e conta', () => {
    const e = tocar([64, 67, 69], [64, 66]);
    expect(e).toMatchObject({ em: 1, errada: 66 });
    expect(tocar([64, 67, 69], [64, 66, 67, 69]).deprimeira).toEqual([true, false, true]);
  });
  it('a corda que acabou de valer e ainda soa não é erro', () => {
    expect(tocar([64, 67], [64, 64])).toMatchObject({ em: 1, erros: 0 });
  });
  it('a mesma nota duas vezes seguidas pede dois toques', () => {
    expect(tocar([64, 64, 67], [64])).toMatchObject({ em: 1 });
    expect(tocar([64, 64, 67], [64, 64])).toMatchObject({ em: 2 });
  });
});

it('a dica diz a nota da vez, o que se ouviu e quando é para repetir', () => {
  expect(dicaDoSolo(COMECO, [64, 64], nomeNota)).toBe('Toque Mi.');
  expect(dicaDoSolo(tocar([64, 67], [62]), [64, 67], nomeNota)).toBe('Ouvi Ré. Toque Mi.');
  expect(dicaDoSolo(tocar([64, 64], [64]), [64, 64], nomeNota)).toBe('Mi de novo.');
  expect(dicaDoSolo(tocar([64], [64]), [64], nomeNota)).toBe('');
});

it('o resultado em palavras', () => {
  expect(resultadoDoSolo(tocar([64, 67], [64, 67]))).toBe('A frase saiu inteira de primeira.');
  expect(resultadoDoSolo(tocar([64, 67], [64, 62, 67]))).toBe('1 de 2 notas de primeira.');
});
