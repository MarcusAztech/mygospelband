import { describe, expect, it } from 'vitest';
import { lerAcorde, formaNoViolao } from './acorde';
import { acordesDaLetra } from './acordes-da-letra';
import { desenhoDoAcorde, dizerDedos, pecasDoAcorde } from './desenho-acorde';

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

it('para canhoto, o desenho vira de lado e nada mais muda', () => {
  const re = [null, null, 0, 2, 3, 2];
  const [destro, canhoto] = [pecasDoAcorde(re), pecasDoAcorde(re, true)];
  const viradas = (p: typeof destro) => p.dedos.map((d) => ({ ...d, x: 2 * 14 + 5 * 12 - d.x }));
  expect(canhoto.dedos).toEqual(viradas(destro));
  expect(canhoto.dedos).not.toEqual(destro.dedos);
  expect([canhoto.largura, canhoto.altura]).toEqual([destro.largura, destro.altura]);
});

describe('os dedos no desenho', () => {
  const dedos = (forma: Parameters<typeof pecasDoAcorde>[0]) => pecasDoAcorde(forma).dedos.map((d) => d.dedo);
  it('cada bolinha diz o dedo', () => {
    expect(dedos(formaNoViolao(lerAcorde('C')!)!)).toEqual([3, 2, 1]);
  });
  it('a pestana é uma barra só, com o 1 na corda mais grossa', () => {
    const p = pecasDoAcorde([1, 3, 3, 2, 1, 1]);
    expect(p.dedos.map((d) => d.dedo)).toEqual([1, 3, 4, 2]);
    const [grossa, fina] = [p.dedos[0]!, p.soltas];
    expect(p.barra).toBe(`M${grossa.x} ${grossa.y}H${grossa.x + 5 * 12}`);
    expect(fina).toEqual([]);
    expect(pecasDoAcorde([1, 3, 3, 2, 1, 1], true).barra).toMatch(/^M74 .*H14$/);
  });
  it('quando quatro dedos não bastam, ficam só os lugares', () => {
    expect(pecasDoAcorde([1, 0, 2, 3, 4, 5]).barra).toBeNull();
    expect(dedos([1, 0, 2, 3, 4, 5])).toEqual([null, null, null, null, null]);
  });
  it('diz os dedos em uma frase', () => {
    expect(dizerDedos([null, 3, 2, 0, 1, 0])).toBe('Dedos: 3 na corda 5, 2 na corda 4, 1 na corda 2.');
    expect(dizerDedos([1, 3, 3, 2, 1, 1])).toBe('Dedos: 1 deitado da corda 6 à 1, 3 na corda 5, 4 na corda 4, 2 na corda 3.');
    expect(dizerDedos([1, 0, 2, 3, 4, 5])).toBeNull();
    expect(dizerDedos([0, 0, 0, 0, 0, 0])).toBeNull();
  });
  it('no papel, o número vai dentro da bolinha', () => {
    expect(desenhoDoAcorde(formaNoViolao(lerAcorde('C')!)!).match(/>[123]<\/text>/g)).toHaveLength(3);
  });
});
