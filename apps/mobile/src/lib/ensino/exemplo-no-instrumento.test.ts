import { expect, it } from 'vitest';
import { exemploNasTeclas, exemploNoViolao, nomesDoExemplo, soUmaPorVez } from './exemplo-no-instrumento';
import { notasDaForma } from './avaliacao';

const VIOLAO = [40, 45, 50, 55, 59, 64];
const DO = [60, 64, 67];

it('separa o exemplo de notas soltas do que tem acorde', () => {
  expect(soUmaPorVez([[60], [62]])).toBe(true);
  expect(soUmaPorVez([[60], [60, 64]])).toBe(false);
});

it('no teclado, cada passo são as próprias teclas', () => {
  expect(exemploNasTeclas([[60], DO])).toEqual([[60], DO]);
});

it('no violão, o acorde vira a forma de sempre', () => {
  expect(exemploNoViolao([DO, [60, 63, 67]])).toEqual([[null, 3, 2, 0, 1, 0], expect.any(Array)]);
  expect(exemploNoViolao([[43, 59, 62, 67], [42, 57, 62, 66], [40, 55, 59, 64]])![2]).toEqual([0, 2, 2, 0, 0, 0]);
});

it('a nota sozinha fica no mesmo lugar em que está no acorde, e a ordem de grave para agudo não muda', () => {
  const passos = exemploNoViolao([[60], [64], [67], DO])!;
  const sozinhas = passos.slice(0, 3).map((f) => notasDaForma(VIOLAO, f)[0]!);
  expect(sozinhas.map((n) => n - sozinhas[0]!)).toEqual([0, 4, 7]);
  for (const f of passos.slice(0, 3)) f.forEach((casa, i) => { if (casa !== null) expect(casa).toBe(passos[3]![i]); });
});

it('duas notas juntas ficam em cordas diferentes, na distância que soa', () => {
  const [, , junto] = exemploNoViolao([[60], [64], [60, 64]])!;
  const [a, b] = notasDaForma(VIOLAO, junto!);
  expect(b! - a!).toBe(4);
});

it('todos os exemplos com acorde do dicionário têm lugar no violão', () => {
  const exemplos = [[[60], [64], [60, 64]], [[60], [67], [60, 67]], [DO, [61, 64, 69], [62, 66, 69]], [DO, [64, 67, 72], [67, 72, 76]], [DO, [59, 62, 67], [60, 64, 69], [60, 65, 69]],
    [[40, 47, 52]], [[55, 59, 62, 65], [55, 60, 64]], [[52, 55, 59, 64], [52, 55, 59, 62]], [[59, 62, 65], DO], [DO, [...DO, 74]], [[60], [62], [64], [60, 64], [62, 65], [64, 67]]];
  expect(exemplos.flatMap((e, i) => { const v = exemploNoViolao(e); return v?.length === e.length && v.every((f) => f.some((c) => c !== null)) ? [] : [i]; })).toEqual([]);
});

it('o nome de cada passo: o da legenda quando ela já é uma cifra, senão o das notas', () => {
  expect(nomesDoExemplo('C, G, Am e F', [DO, [59, 62, 67], [60, 64, 69], [60, 65, 69]])).toEqual(['C', 'G', 'Am', 'F']);
  expect(nomesDoExemplo('Em e Em7', [[52, 55, 59, 64], [52, 55, 59, 62]])).toEqual(['Em', 'Em7']);
  expect(nomesDoExemplo('Dó, Mi, Sol e o acorde', [[60], [64], [67], DO])).toEqual(['Dó', 'Mi', 'Sol', 'C']);
  expect(nomesDoExemplo('Dó maior e Dó menor', [DO, [60, 63, 67]])).toEqual(['C', 'Cm']);
  expect(nomesDoExemplo('Dó, Mi e os dois juntos', [[60], [64], [60, 64]])).toEqual(['Dó', 'Mi', 'Dó e Mi']);
});

it('com a cifra na legenda, o violão faz o acorde com o baixo nele', () => {
  expect(exemploNoViolao([DO, [59, 62, 67]], ['C', 'G'])![1]).toEqual([3, 2, 0, 0, 0, 3]);
});
