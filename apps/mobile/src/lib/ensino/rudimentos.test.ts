import { expect, it } from 'vitest';
import { maosDe, RUDIMENTOS, sonsDoRudimento } from './rudimentos';

const de = (id: string) => RUDIMENTOS.find((r) => r.id === id)!;

it('o paradiddle é o de todo método: direita, esquerda, direita, direita, e o contrário', () => {
  expect(maosDe(de('paradiddle'), false).slice(0, 8).join('')).toBe('DEDDEDEE');
  expect(maosDe(de('duplo'), false).slice(0, 8).join('')).toBe('DDEEDDEE');
  expect(maosDe(de('paradiddle-duplo'), false).join('')).toBe('DEDEDDEDEDEE');
});

it('começando pela esquerda, as mãos trocam de lugar', () => {
  expect(maosDe(de('paradiddle'), true).slice(0, 8).join('')).toBe('EDEEDEDD');
});

it('todo exercício enche o compasso, emenda na volta e usa as duas mãos por igual', () => {
  for (const r of RUDIMENTOS) {
    const maos = maosDe(r, false);
    expect([r.id, maos.length % r.tempos]).toEqual([r.id, 0]);
    expect([r.id, maos.filter((m) => m === 'D').length]).toEqual([r.id, maos.length / 2]);
    // Mais de dois toques seguidos na mesma mão, contando a emenda, já é outro exercício.
    const emenda = [...maos, ...maos.slice(0, 2)];
    expect([r.id, emenda.some((m, i) => i > 1 && m === emenda[i - 1] && m === emenda[i - 2])]).toEqual([r.id, false]);
    expect(r.acentos.every((a) => a < maos.length)).toBe(true);
  }
  expect(new Set(RUDIMENTOS.map((r) => r.id)).size).toBe(RUDIMENTOS.length);
});

it('os toques são iguais no tempo, o acento soa mais forte e o pulso marca o tempo', () => {
  const r = de('paradiddle');
  const sons = sonsDoRudimento(r, 60, true).flatMap((s) => ('peca' in s ? [s] : []));
  const caixa = sons.filter((s) => s.peca === 'caixa');
  expect(caixa.map((s) => s.em)).toEqual(Array.from({ length: 16 }, (_, i) => i / 4));
  const forte = Math.max(...caixa.map((s) => s.volume!));
  expect(caixa.flatMap((s, i) => (s.volume === forte ? [i] : []))).toEqual(r.acentos);
  expect(sons.filter((s) => s.peca === 'chimbal').map((s) => s.em)).toEqual([0, 1, 2, 3]);
});

it('sem o exemplo, fica só o pulso', () => {
  expect(new Set(sonsDoRudimento(de('simples'), 60, false).map((s) => ('peca' in s ? s.peca : 'nota')))).toEqual(new Set(['bumbo', 'chimbal']));
});
