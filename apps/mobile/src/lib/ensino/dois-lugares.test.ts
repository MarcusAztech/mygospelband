import { expect, it } from 'vitest';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { dizerNoTeclado, dizerNosLugares, dedosDosLugares, doisLugares } from './dois-lugares';

const altura = (afinacao: number[], p: { corda: number; casa: number }) => afinacao[afinacao.length - p.corda]! + p.casa;

it('distância curta fica na mesma corda, para contar as casas', () => {
  expect(doisLugares(60, 64, AFINACAO_VIOLAO)).toEqual([{ corda: 2, casa: 1 }, { corda: 2, casa: 5 }]);
  expect(doisLugares(60, 59, AFINACAO_VIOLAO)).toEqual([{ corda: 2, casa: 1 }, { corda: 2, casa: 0 }]);
});

it('as duas juntas nunca dividem a corda', () => {
  for (let base = 48; base <= 64; base++) for (let s = 1; s <= 12; s++) {
    const [a, b] = doisLugares(base, base + s, AFINACAO_VIOLAO, true)!;
    expect([base, s, a.corda !== b.corda]).toEqual([base, s, true]);
  }
});

it('toda pergunta cabe na mão, com a distância certa, no violão e no contrabaixo', () => {
  for (const afinacao of [AFINACAO_VIOLAO, AFINACAO_BAIXO]) for (let base = 48; base <= 76; base++) for (let s = -12; s <= 12; s++) {
    if (!s || base + s < 48 || base + s > 76) continue;
    for (const juntas of [false, true]) {
      const [a, b] = doisLugares(base, base + s, afinacao, juntas)!;
      expect(altura(afinacao, b) - altura(afinacao, a)).toBe(s);
      if (a.casa && b.casa) expect(Math.abs(a.casa - b.casa)).toBeLessThanOrEqual(4);
    }
  }
});

it('um dedo por casa, e sem dedo quando a mão precisa andar', () => {
  expect(dedosDosLugares([{ corda: 5, casa: 3 }, { corda: 4, casa: 5 }])).toEqual([{ corda: 5, casa: 3, dedo: 1 }, { corda: 4, casa: 5, dedo: 3 }]);
  expect(dedosDosLugares([{ corda: 5, casa: 3 }, { corda: 4, casa: 3 }])!.map((d) => d.dedo)).toEqual([1, 2]);
  expect(dedosDosLugares([{ corda: 5, casa: 3 }, { corda: 4, casa: 0 }])!.map((d) => d.dedo)).toEqual([3]);
  expect(dedosDosLugares([{ corda: 2, casa: 1 }, { corda: 2, casa: 5 }])).toBeUndefined();
});

it('diz em palavras o caminho no braço e no teclado', () => {
  expect(dizerNosLugares([{ corda: 2, casa: 1 }, { corda: 2, casa: 5 }], false)).toBe('Na corda 2, da casa 1 para a casa 5: 4 casas.');
  expect(dizerNosLugares([{ corda: 2, casa: 1 }, { corda: 2, casa: 0 }], false)).toBe('Na corda 2, da casa 1 para a corda solta: 1 casa.');
  expect(dizerNosLugares([{ corda: 5, casa: 3 }, { corda: 4, casa: 5 }], false)).toBe('Da corda 5, casa 3, para a corda 4, casa 5.');
  expect(dizerNosLugares([{ corda: 5, casa: 3 }, { corda: 4, casa: 0 }], true)).toBe('Corda 5, casa 3, junto com a corda 4 solta.');
  expect(dizerNoTeclado(7)).toBe('Sobe 7 teclas, contando as pretas.');
  expect(dizerNoTeclado(-1)).toBe('Desce 1 tecla, contando as pretas.');
});
