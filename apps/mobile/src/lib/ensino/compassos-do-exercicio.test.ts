import { describe, expect, it } from 'vitest';
import type { Exercicio } from '@mgb/contratos';
import { compassoSeguinte, golpesDoCompasso } from './compassos-do-exercicio';

type Levada = Extract<Exercicio, { tipo: 'levada' }>;
const levada = (tempos: number, ...golpes: [number, 'bumbo' | 'caixa'][]): Levada => ({ id: 'l', tipo: 'levada', instrucao: '', bpm: 60, tempos, golpes: golpes.map(([tempo, peca]) => ({ tempo, peca })) });

describe('golpesDoCompasso', () => {
  it('traz só os golpes do compasso, contados do começo dele', () => {
    expect(golpesDoCompasso(levada(8, [0, 'bumbo'], [4, 'caixa'], [6.5, 'bumbo']), 1)).toEqual([{ tempo: 0, peca: 'caixa' }, { tempo: 2.5, peca: 'bumbo' }]);
  });
  it('terço de tempo no fim do compasso não escapa para o seguinte', () => {
    const ex: Levada = { ...levada(4, [5 / 3, 'bumbo'], [2, 'caixa']), compasso: '6/8' };
    expect(golpesDoCompasso(ex, 0)).toHaveLength(1);
    expect(golpesDoCompasso(ex, 1)).toEqual([{ tempo: 0, peca: 'caixa' }]);
  });
});

describe('compassoSeguinte', () => {
  const comVirada = levada(12, [0, 'bumbo'], [4, 'bumbo'], [8, 'caixa']);
  it('quando o desenho muda em algum lugar, mostra sempre o próximo e diz se é ali que muda', () => {
    expect(compassoSeguinte(comVirada, 0)).toEqual({ compasso: 1, muda: false });
    expect(compassoSeguinte(comVirada, 1)).toEqual({ compasso: 2, muda: true });
  });
  it('no último compasso não há próximo, mas o lugar dele continua guardado', () => {
    expect(compassoSeguinte(comVirada, 2)).toEqual({ compasso: null, muda: false });
  });
  it('levada toda igual não precisa disso', () => {
    expect(compassoSeguinte(levada(8, [0, 'bumbo'], [4, 'bumbo']), 0)).toBeNull();
  });
});
