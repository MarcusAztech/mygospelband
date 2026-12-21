import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { avaliarCanto, avaliarRitmo, avaliarSequencia, centsDaNota, type Toque } from './avaliacao';

const toque = (nota: number, t: number): Toque => ({ tipo: 'toque', nota, t });
const solta = (nota: number, t: number): Toque => ({ tipo: 'solta', nota, t });

describe('sequência de notas', () => {
  const ex: Exercicio = { id: 'a', tipo: 'notas', instrucao: '', notas: [60, 62, 64] };
  it('sem erro vale 100', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), solta(60, 100), toque(62, 200), toque(64, 400)]);
    expect(e).toMatchObject({ terminou: true, nota: 100, passo: 3 });
  });
  it('nota errada desconta e mostra qual era', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), toque(61, 100)]);
    expect(e).toMatchObject({ terminou: false, errada: 61, alvo: [62], passo: 1 });
    expect(e.retorno).toContain('Ré');
    expect(avaliarSequencia(ex, [toque(60, 0), toque(61, 100), toque(62, 200), toque(64, 300)]).nota).toBe(75);
  });
});

describe('acorde', () => {
  const ex: Exercicio = { id: 'a', tipo: 'acorde', instrucao: '', nome: 'C', notas: [60, 64, 67] };
  it('notas juntas valem 100', () => {
    expect(avaliarSequencia(ex, [toque(64, 0), toque(60, 20), toque(67, 40)]).nota).toBe(100);
  });
  it('notas espalhadas contam com desconto', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), toque(64, 300), toque(67, 600)]);
    expect(e.terminou).toBe(true);
    expect(e.nota).toBe(92);
  });
  it('no tecladinho da tela dá para montar o acorde uma nota por vez', () => {
    const tela = (tipo: 'toque' | 'solta', nota: number, t: number): Toque => ({ tipo, nota, t, tela: true });
    const e = avaliarSequencia(ex, [tela('toque', 60, 0), tela('solta', 60, 80), tela('toque', 64, 900), tela('solta', 64, 950), tela('toque', 67, 1800)]);
    expect(e).toMatchObject({ terminou: true, nota: 100 });
  });
  it('soltar antes de completar desmonta o acorde', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), solta(60, 50), toque(64, 60), toque(67, 70)]);
    expect(e.terminou).toBe(false);
    expect(e.acertadas).toEqual([64, 67]);
  });
});

describe('ritmo', () => {
  it('no tempo vale 100; adiantado é apontado', () => {
    const certos = [0, 1, 2, 3].map((i) => toque(60, 1000 + i * 1000));
    expect(avaliarRitmo(60, 4, 1000, certos, 60).nota).toBe(100);
    const adiantados = [0, 1, 2, 3].map((i) => toque(60, 1000 + i * 1000 - 120));
    const r = avaliarRitmo(60, 4, 1000, adiantados, 60);
    expect(r.tendenciaMs).toBe(-120);
    expect(r.nota).toBe(80);
    expect(r.retorno).toContain('adiantou');
  });
  it('batida sem toque conta como erro', () => {
    expect(avaliarRitmo(60, 4, 0, [toque(60, 0)], 60).acertos).toBe(1);
  });
});

describe('canto', () => {
  it('cents ignoram a oitava', () => {
    expect(Math.round(centsDaNota(261.63, 48))).toBe(0);
    expect(Math.round(centsDaNota(440, 69))).toBe(0);
    expect(Math.round(centsDaNota(440 * 2 ** (30 / 1200), 57))).toBe(30);
  });
  it('nota é a fatia dentro da tolerância', () => {
    expect(avaliarCanto([[0, 10, 80, -5]], 50).nota).toBe(75);
    expect(avaliarCanto([[]], 50).retorno).toContain('microfone');
  });
});
