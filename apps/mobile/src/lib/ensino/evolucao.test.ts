import type { TreinoFeito } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { evolucao } from './evolucao';

let n = 0;
const feito = (nota: number, extra: Partial<TreinoFeito> = {}): TreinoFeito => ({
  id: String(n++), instrumento: 'baixo', inteira: false, nota, bpm: 72, partes: [], feitoEm: '2026-12-21T20:00:00.000Z', ...extra,
});

describe('evolução nos treinos', () => {
  // A API manda do mais novo para o mais antigo.
  it('mostra as notas na ordem em que aconteceram, com a melhor e a variação', () => {
    const e = evolucao([feito(85), feito(90), feito(60)], 'baixo', false)!;
    expect(e.notas).toEqual([60, 90, 85]);
    expect(e.frase).toBe('Você começou com 60 e no último fez 85. Sua melhor nota é 90.');
  });
  it('não mistura instrumento nem exercícios com música inteira', () => {
    const lista = [feito(10, { instrumento: 'voz' }), feito(20, { inteira: true }), feito(70)];
    expect(evolucao(lista, 'baixo', false)!.notas).toEqual([70]);
    expect(evolucao(lista, 'baixo', false)!.frase).toBe('Primeiro treino guardado: 70. Volte amanhã e compare.');
  });
  it('sem treino não mostra nada', () => {
    expect(evolucao([], 'baixo', false)).toBeNull();
  });
  it('mostra só os dez últimos', () => {
    expect(evolucao(Array.from({ length: 14 }, (_, i) => feito(i)), 'baixo', false)!.notas).toHaveLength(10);
  });
  it('na música inteira, aponta a parte que mais pesa nas três últimas', () => {
    const vez = (verso: number, ponte: number | null) => feito(80, { inteira: true, partes: [{ nome: 'Verso', nota: verso }, { nome: 'Ponte', nota: ponte }] });
    expect(evolucao([vez(90, 50), vez(85, null), vez(95, 60), vez(0, 100)], 'baixo', true)!.parteFraca).toBe('Ponte');
    expect(evolucao([vez(95, 92), vez(96, 93)], 'baixo', true)!.parteFraca).toBeNull();
    expect(evolucao([vez(90, 50)], 'baixo', true)!.parteFraca).toBeNull();
  });
});
