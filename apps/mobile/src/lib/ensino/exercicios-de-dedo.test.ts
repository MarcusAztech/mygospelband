import { describe, expect, it } from 'vitest';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { DE_CORDA, DE_TECLA, dedoNaTecla, notasNasCordas, notasNasTeclas, sonsDosDedos } from './exercicios-de-dedo';

const corda = (id: string) => DE_CORDA.find((e) => e.id === id)!;
const tecla = (id: string) => DE_TECLA.find((e) => e.id === id)!;

describe('nas cordas', () => {
  it('um dedo por casa: sobe da corda grossa à fina e volta ao contrário', () => {
    const notas = notasNasCordas(corda('um-por-casa'), AFINACAO_VIOLAO, 5).map((p) => p.notas[0]!);
    expect(notas.slice(0, 5).map(({ corda: c, casa, dedo }) => [c, casa, dedo])).toEqual([[6, 5, 1], [6, 6, 2], [6, 7, 3], [6, 8, 4], [5, 5, 1]]);
    expect(notas.slice(24, 26).map(({ corda: c, casa, dedo }) => [c, casa, dedo])).toEqual([[1, 8, 4], [1, 7, 3]]);
    expect(notas).toHaveLength(48);
    expect(notas[0]!.nota).toBe(45);
  });

  it('a aranha usa duas cordas vizinhas ao mesmo tempo', () => {
    const notas = notasNasCordas(corda('aranha'), AFINACAO_BAIXO, 5).map((p) => p.notas[0]!);
    expect(notas.slice(0, 4).map(({ corda: c, dedo }) => [c, dedo])).toEqual([[4, 1], [3, 2], [4, 3], [3, 4]]);
  });

  it('todo exercício cabe em qualquer braço, fecha o tempo e cada dedo fica na sua casa', () => {
    for (const e of DE_CORDA) for (const afinacao of [AFINACAO_VIOLAO, AFINACAO_BAIXO]) for (const casa of [1, 5, 7]) {
      const passos = notasNasCordas(e, afinacao, casa);
      expect([e.id, passos.length % 2]).toEqual([e.id, 0]);
      for (const { notas: [n] } of passos) {
        expect([e.id, n!.corda >= 1 && n!.corda <= afinacao.length]).toEqual([e.id, true]);
        expect([e.id, n!.casa]).toEqual([e.id, casa + n!.dedo - 1]);
      }
    }
  });
});

describe('no teclado', () => {
  it('na mão direita o polegar fica no Dó central; na esquerda, no Sol abaixo dele', () => {
    expect([1, 2, 3, 4, 5].map((d) => dedoNaTecla('D', d))).toEqual([60, 62, 64, 65, 67]);
    expect([1, 2, 3, 4, 5].map((d) => dedoNaTecla('E', d))).toEqual([55, 53, 52, 50, 48]);
  });

  it('as duas mãos juntas usam o mesmo dedo', () => {
    const [primeiro] = notasNasTeclas(tecla('cinco'), 'DE');
    expect(primeiro!.notas).toEqual([{ mao: 'D', dedo: 1, nota: 60 }, { mao: 'E', dedo: 1, nota: 55 }]);
    expect(notasNasTeclas(tecla('cinco'), 'E')[0]!.notas).toEqual([{ mao: 'E', dedo: 1, nota: 55 }]);
  });

  it('todo exercício fecha o tempo e emenda na volta sem repetir a tecla', () => {
    for (const e of DE_TECLA) {
      expect([e.id, e.dedos.length % 4]).toEqual([e.id, 0]);
      expect([e.id, e.dedos.some((d, i) => d === e.dedos.at(i - 1))]).toEqual([e.id, false]);
    }
  });
});

it('duas notas por tempo, com o pulso marcado; sem o exemplo fica só o pulso', () => {
  const passos = notasNasTeclas(tecla('cinco'), 'DE').slice(0, 4);
  const sons = sonsDosDedos(passos, 60, true);
  expect(sons.flatMap((s) => ('nota' in s ? [[s.nota, s.em]] : []))).toEqual([[60, 0], [55, 0], [62, 0.5], [53, 0.5], [64, 1], [52, 1], [65, 1.5], [50, 1.5]]);
  expect(sons.filter((s) => 'peca' in s).map((s) => s.em)).toEqual([0, 1]);
  expect(sonsDosDedos(passos, 60, false).every((s) => 'peca' in s)).toBe(true);
});
