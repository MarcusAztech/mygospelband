import { expect, it } from 'vitest';
import type { SomDaBatida } from './batidas';
import { noTrecho, sonsDosTrechos, trechoNoTempo, trechosDe } from './trechos';

const trechos = trechosDe(['G_D', 'Em'], '4/4');

it('cada acorde sabe em que compasso está, onde entra e quanto dura', () => {
  expect(trechos).toEqual([{ compasso: 0, de: 0, dura: 2 }, { compasso: 0, de: 2, dura: 2 }, { compasso: 1, de: 0, dura: 4 }]);
  expect(trechosDe(['G_D'], '3/4').map((t) => t.dura)).toEqual([2, 1]);
});
it('o acorde da vez muda no meio do compasso, e a volta recomeça', () => {
  expect([[0, 0], [0, 1.9], [0, 2], [1, 3], [2, 0]].map(([c, t]) => trechoNoTempo(trechos, c!, t!))).toEqual([0, 0, 1, 2, 0]);
});
it('os toques do acorde andam para onde ele entra e param quando ele acaba', () => {
  const toques = [{ tempo: 0, dura: 4 }, { tempo: 1, dura: 1 }, { tempo: 2, dura: 2 }];
  expect(noTrecho(toques, trechos[1]!)).toEqual([{ tempo: 2, dura: 2 }, { tempo: 3, dura: 1 }]);
  expect(noTrecho(toques, trechos[2]!)).toEqual(toques);
});
it('no som, as notas seguem cada acorde e a bateria toca uma vez só', () => {
  const doAcorde = (i: number): SomDaBatida[] => [{ nota: 40 + i, em: 0, dura: 4, volume: 1 }, { nota: 50 + i, em: 3, dura: 1, volume: 1 }, { peca: 'caixa', em: 3, volume: 1 }];
  expect(sonsDosTrechos(trechos, 0, 60, doAcorde)).toEqual([
    { nota: 40, em: 0, dura: 2, volume: 1 }, { peca: 'caixa', em: 3, volume: 1 }, { nota: 41, em: 2, dura: 2, volume: 1 },
  ]);
  expect(sonsDosTrechos(trechos, 3, 60, doAcorde)).toEqual(doAcorde(2));
});
