import { expect, it } from 'vitest';
import { lerAcorde, formaNoViolao } from './acorde';
import { acordesDaLetra } from './acordes-da-letra';
import { pecasDoAcorde } from './desenho-acorde';

it('traz cada acorde uma vez, no tom pedido', () => {
  const letra = { conteudo: '[Verso]\nG  C  G\nla la la\n[Refrão]\nEm C D', tom: 'G' };
  expect(acordesDaLetra(letra, 'A')).toEqual(['A', 'D', 'F#m', 'E']);
  expect(acordesDaLetra(letra, null)).toEqual(['G', 'C', 'Em', 'D']);
  expect(acordesDaLetra({ conteudo: 'só letra', tom: null }, 'A')).toEqual([]);
});

it('o desenho conta cordas soltas, abafadas e dedos', () => {
  const p = pecasDoAcorde(formaNoViolao(lerAcorde('D')!)!);
  expect(p.soltas.length + p.abafadas.length + p.dedos.length).toBe(6);
  expect(p.dedos).toHaveLength(3);
  expect(p.pestana).not.toBeNull();
  expect(pecasDoAcorde([5, 7, 7, 6, 5, 5])).toMatchObject({ pestana: null, casa: { numero: 5 } });
});
