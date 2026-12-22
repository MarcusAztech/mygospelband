import { describe, expect, it } from 'vitest';
import { trechoEmSons } from './qual-compasso';

describe('trecho para dizer o compasso', () => {
  it('põe cada som na hora, em segundos, com as notas mais baixas do que a bateria', () => {
    const sons = trechoEmSons({ rotulo: '3/4', passos: 6, sons: [
      { passo: 0, dura: 6, pecas: [], notas: [48, 60, 64] }, { passo: 2, dura: 1, pecas: ['caixa', 'chimbal'], notas: [] },
    ] }, 250);
    expect(sons.notas.map((n) => [n.nota, n.em, n.dura])).toEqual([[48, 0, 1.5], [60, 0, 1.5], [64, 0, 1.5]]);
    expect(sons.pecas).toMatchObject([{ peca: 'caixa', em: 0.5 }, { peca: 'chimbal', em: 0.5 }]);
  });
  it('sem bateria, o grave se destaca do acorde, porque é ele que diz onde está o apoio', () => {
    const { notas } = trechoEmSons({ rotulo: '6/8', passos: 6, sons: [{ passo: 0, dura: 2, pecas: [], notas: [43] }, { passo: 1, dura: 1, pecas: [], notas: [60, 64, 67] }] }, 250);
    expect(notas[0]!.volume).toBeGreaterThan(notas[1]!.volume);
  });
});
