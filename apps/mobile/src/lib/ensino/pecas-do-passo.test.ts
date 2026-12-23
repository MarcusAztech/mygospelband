import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { pecasDoPasso } from './pecas-do-passo';

type Levada = Extract<Exercicio, { tipo: 'levada' }>;
const chimbal = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((tempo) => ({ tempo, peca: 'chimbal' as const }));
const ex: Levada = {
  id: 'x', tipo: 'levada', instrucao: '', bpm: 80, tempos: 8,
  golpes: [...chimbal, { tempo: 0, peca: 'bumbo' }, { tempo: 1, peca: 'caixa' }, { tempo: 2, peca: 'bumbo' }, { tempo: 3, peca: 'caixa' },
    { tempo: 4, peca: 'caixa' }, { tempo: 4.5, peca: 'caixa' }, { tempo: 5, peca: 'caixa' }, { tempo: 5.5, peca: 'caixa' }],
};

describe('pecasDoPasso', () => {
  it('tocando, só as peças deste passo, com a mão ou o pé', () => {
    expect(pecasDoPasso(ex, 0, 0)).toEqual({ chimbal: 'D', bumbo: 'pé' });
    expect(pecasDoPasso(ex, 0, 2)).toEqual({ chimbal: 'D', caixa: 'E' });
    expect(pecasDoPasso(ex, 0, 1)).toEqual({ chimbal: 'D' });
  });
  it('cada compasso tem as suas', () => {
    expect(pecasDoPasso(ex, 1, 1)).toEqual({ caixa: 'E' });
    expect(pecasDoPasso(ex, 1, 6)).toEqual({});
  });
  it('parado, tudo o que o compasso usa, com as mãos que passam por cada peça', () => {
    expect(pecasDoPasso(ex, 0, null)).toEqual({ chimbal: 'D', bumbo: 'pé', caixa: 'E' });
    expect(pecasDoPasso(ex, 1, null)).toEqual({ caixa: 'D e E' });
  });
  it('sem um jeito só de dividir as mãos, a peça vem sem mão', () => {
    const duro: Levada = { ...ex, tempos: 4, golpes: [{ tempo: 0.5, peca: 'caixa' }, { tempo: 1, peca: 'caixa' }, { tempo: 1.5, peca: 'caixa' }] };
    expect(pecasDoPasso(duro, 0, 1)).toEqual({ caixa: '' });
  });
});
