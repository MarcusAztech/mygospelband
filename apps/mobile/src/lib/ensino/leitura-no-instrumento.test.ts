import type { NotaEscrita } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { notaDaCorda } from './avaliacao';
import { instrumentosDaClave, nomeDoQueSeLeu, ondeSeLe, quadroDaLeitura } from './leitura-no-instrumento';

const n = (passo: number, acidente: -1 | 0 | 1 = 0): NotaEscrita => ({ passo, acidente });

it('cada clave no instrumento que a usa', () => {
  expect(instrumentosDaClave('sol')).toEqual(['teclado', 'violao']);
  expect(instrumentosDaClave('fa')).toEqual(['teclado', 'baixo']);
  expect(ondeSeLe('sol', 'violao')).toBe('violao');
  expect(ondeSeLe('fa', 'violao')).toBe('teclado');
  expect(ondeSeLe('fa', 'nome')).toBe('teclado');
});

it('no teclado, a tecla é a da altura escrita', () => {
  const q = quadroDaLeitura([n(30), n(28)], 'teclado');
  expect(q.desenho).toEqual({ tipo: 'teclas', notas: [60, 64] });
  expect(q.sons.map((s) => 'nota' in s && s.nota)).toEqual([64, 60]);
});

it('no violão, o Dó central escrito é a casa 3 da corda 5, e soa uma oitava abaixo', () => {
  const q = quadroDaLeitura([n(28)], 'violao');
  expect(q.onde).toEqual([{ corda: 5, casa: 3 }]);
  expect(q.sons.map((s) => 'nota' in s && s.nota)).toEqual([48]);
});

it('no contrabaixo, o Sol da linha de baixo da clave de fá é a casa 3 da corda 4', () => {
  expect(quadroDaLeitura([n(18)], 'baixo').onde).toEqual([{ corda: 4, casa: 3 }]);
});

it('tudo que o treino escreve tem lugar no braço, mesmo quando a mão precisa andar', () => {
  for (const [onde, afinacao, de, ate] of [['violao', [40, 45, 50, 55, 59, 64], 26, 40], ['baixo', [28, 33, 38, 43], 16, 30]] as const) for (let p = de; p + 3 <= ate; p++) for (const salto of [1, 5]) {
    const notas = [0, 1, 2, 3].map((i) => n(Math.min(ate, p + i * salto)));
    const q = quadroDaLeitura(notas, onde);
    const alturas = q.onde!.map((l) => notaDaCorda([...afinacao], l.corda, l.casa));
    expect(q.sons.map((s) => 'nota' in s && s.nota)).toEqual(alturas);
    expect(q.onde!.every((l) => l.casa >= 0 && l.casa <= 12)).toBe(true);
    expect(alturas).toEqual(quadroDaLeitura(notas, 'teclado').sons.map((s) => 'nota' in s && s.nota - 12));
  }
});

it('com a mão andando, não inventa dedo', () => {
  expect(quadroDaLeitura([n(17), n(30)], 'baixo').dedosNoBraco).toBeUndefined();
});

it('o nome é o que está escrito, também uma oitava abaixo', () => {
  const nome = nomeDoQueSeLeu([n(29, -1), n(31)]);
  expect(nome(61)).toBe('Ré♭');
  expect(nome(49)).toBe('Ré♭');
  expect(nome(53)).toBe('Fá');
  expect(nomeDoQueSeLeu([n(28, 1), n(29, -1)])(61)).toBe('Dó# ou Ré♭');
  expect(nome(60)).toBe('Dó');
});
