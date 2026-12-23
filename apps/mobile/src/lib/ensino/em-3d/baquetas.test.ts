import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { baquetasNoPasso, dizerBateria } from './baquetas';

type Levada = Extract<Exercicio, { tipo: 'levada' }>;
const chimbal = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((tempo) => ({ tempo, peca: 'chimbal' as const }));
const ex: Levada = {
  id: 'x', tipo: 'levada', instrucao: '', bpm: 80, tempos: 4,
  golpes: [...chimbal.slice(1), { tempo: 0, peca: 'prato' }, { tempo: 0, peca: 'bumbo' }, { tempo: 1, peca: 'caixa' }, { tempo: 2, peca: 'bumbo' }, { tempo: 3, peca: 'caixa' }],
};

describe('baquetasNoPasso', () => {
  it('no toque, a mão bate na peça; a outra já espera em cima da próxima dela', () => {
    expect(baquetasNoPasso(ex, 0, 0)).toEqual({ D: { peca: 'prato', bate: true }, E: { peca: 'caixa', bate: false }, pe: true, acesas: ['prato', 'bumbo'] });
    expect(baquetasNoPasso(ex, 0, 2)).toEqual({ D: { peca: 'chimbal', bate: true }, E: { peca: 'caixa', bate: true }, pe: false, acesas: ['chimbal', 'caixa'] });
  });
  it('depois do último toque, a mão volta para o primeiro do exercício', () => {
    const soUm: Levada = { ...ex, golpes: [{ tempo: 0, peca: 'prato' }, { tempo: 1, peca: 'chimbal' }] };
    expect(baquetasNoPasso(soUm, 0, 1).D).toEqual({ peca: 'chimbal', bate: false });
    expect(baquetasNoPasso(soUm, 0, 5).D).toEqual({ peca: 'prato', bate: false });
  });
  it('parada, ninguém bate e as mãos esperam no começo do compasso', () => {
    expect(baquetasNoPasso(ex, 0, null)).toEqual({ D: { peca: 'prato', bate: false }, E: { peca: 'caixa', bate: false }, pe: false, acesas: [] });
  });
  it('a mão que não toca nada descansa; sem um jeito só de dividir, as baquetas somem', () => {
    const soChimbal: Levada = { ...ex, golpes: chimbal };
    expect(baquetasNoPasso(soChimbal, 0, 0).E).toEqual({ peca: null, bate: false });
    const duro: Levada = { ...ex, golpes: [{ tempo: 0.5, peca: 'caixa' }, { tempo: 1, peca: 'caixa' }, { tempo: 1.5, peca: 'caixa' }] };
    expect(baquetasNoPasso(duro, 0, 1)).toEqual({ D: null, E: null, pe: false, acesas: ['caixa'] });
  });
});

it('diz em voz alta as mãos da levada, não o instante', () => {
  expect(dizerBateria(ex, 0)).toBe('Neste compasso: bumbo com o pé, caixa com a esquerda, chimbal com a direita, prato com a direita.');
});
