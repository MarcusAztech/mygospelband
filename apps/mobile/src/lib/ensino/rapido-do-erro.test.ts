import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { rapidoDoErro } from './rapido-do-erro';

const ex = (tipo: Exercicio['tipo'], bpm?: number) => ({ tipo, ...(bpm ? { bpm } : {}) }) as Exercicio;
const violao = { exercicios: [ex('cifras'), ex('batida', 60), ex('batida', 84)], rapidos: ['trocas', 'dedilhado', 'decorar', 'escalas', 'graus', 'pulso'] as const };
const notas = (...n: (number | null)[]) => n;

describe('por qual treino rápido começar', () => {
  it('acordes ruins pedem troca, e tempo ruim pede segurar o tempo', () => {
    expect(rapidoDoErro(violao, notas(40, 80, 75))).toEqual({ tipo: 'trocas', motivo: 'O que mais escapou foram os acordes. Comece por este.' });
    expect(rapidoDoErro(violao, notas(95, 80, 50))).toEqual({ tipo: 'pulso', motivo: 'O que mais escapou foi o tempo. Comece por este.' });
  });
  it('cada instrumento tem o seu', () => {
    expect(rapidoDoErro({ exercicios: [ex('progressao')], rapidos: ['inversoes', 'pulso'] }, notas(30))?.tipo).toBe('inversoes');
    expect(rapidoDoErro({ exercicios: [ex('cordas')], rapidos: ['ligar', 'decorar'] }, notas(30))).toEqual({ tipo: 'decorar', motivo: 'O que mais escapou foram as notas. Comece por este.' });
    expect(rapidoDoErro({ exercicios: [ex('cantar')], rapidos: ['vozes', 'numeros'] }, notas(30))?.tipo).toBe('numeros');
    expect(rapidoDoErro({ exercicios: [ex('levada', 84)], rapidos: ['puxar', 'pulso'] }, notas(30))?.tipo).toBe('pulso');
  });
  it('exercício pulado vale zero, como na nota do treino', () => {
    expect(rapidoDoErro(violao, notas(80, null, 85))?.tipo).toBe('pulso');
  });
  it('sem erro que conte, ou sem o treino certo na lista, não aponta nenhum', () => {
    expect(rapidoDoErro(violao, notas(90, 95, 100))).toBeNull();
    expect(rapidoDoErro({ ...violao, rapidos: ['escalas'] }, notas(40, 80, 75))).toBeNull();
    expect(rapidoDoErro({ exercicios: [], rapidos: ['escalas'] }, [])).toBeNull();
  });
});
