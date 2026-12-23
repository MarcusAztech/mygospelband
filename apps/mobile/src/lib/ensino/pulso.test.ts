import type { AndamentoDoPulso } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { avaliarPulso, pulsosDoTreino } from './pulso';

const andamento: AndamentoDoPulso = { titulo: null, bpm: 60, compasso: '4/4', pulsos: 4, comClique: 2, semClique: 1 };
const pulsos = pulsosDoTreino(andamento, 2);
const INICIO = 5000;
/** Um toque por pulso, com o erro que `erro` der, em ms. Nulo: não tocou. */
const tocar = (erro: (p: (typeof pulsos)[number], i: number) => number | null) =>
  pulsos.flatMap((p, i) => { const e = erro(p, i); return e === null ? [] : [INICIO + i * 1000 + e]; });
const avaliar = (toques: number[]) => avaliarPulso(andamento, pulsos, INICIO, toques);
/** Quantos pulsos já se passaram neste silêncio, contando este. */
const noSilencio = (i: number) => (i % 12) - 7;

describe('pulsos do treino', () => {
  it('alterna com e sem clique e termina com um compasso de clique, para a pessoa se achar', () => {
    expect(pulsos.map((p) => (p.vez === null ? (p.forte ? 'X' : 'x') : '.')).join('')).toBe('XxxxXxxx....XxxxXxxx....Xxxx');
    expect(pulsos.filter((p) => p.vez !== null).map((p) => p.vez)).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
  });
});

describe('nota do pulso', () => {
  it('quem segura o tempo tira 100, e o atraso igual do começo ao fim é do aparelho', () => {
    expect(avaliar(tocar(() => 0))).toMatchObject({ nota: 100, bpmSemClique: 60, voltas: [0, 0] });
    expect(avaliar(tocar(() => 90))).toMatchObject({ nota: 100, bpmSemClique: 60, voltas: [0, 0] });
  });
  it('quem corre sem o clique vê a quantos BPM foi e quanto chegou antes', () => {
    const r = avaliar(tocar((p, i) => (p.vez === null ? 0 : -40 * noSilencio(i))));
    expect(r).toMatchObject({ bpmSemClique: 63, voltas: [-160, -160] });
    expect(r.nota).toBeLessThan(90);
    expect(r.retorno).toMatch(/correu.*60.*63/);
  });
  it('conta cada batida para o desenho, já sem o atraso do aparelho, e marca onde o clique sumiu', () => {
    const { toques } = avaliar(tocar((p, i) => (i === 9 ? null : p.vez === null ? 90 : 90 - 40 * noSilencio(i))));
    expect(toques).toHaveLength(pulsos.length);
    expect(toques[0]).toEqual({ tempo: 0, desvio: 0, sozinho: false });
    expect(toques[8]).toEqual({ tempo: 8, desvio: -40, sozinho: true });
    expect(toques[9]).toEqual({ tempo: 9, desvio: null, sozinho: true });
  });
  it('quem arrasta vê o contrário', () => {
    const r = avaliar(tocar((p, i) => (p.vez === null ? 0 : 60 * noSilencio(i))));
    expect(r).toMatchObject({ bpmSemClique: 57, voltas: [240, 240] });
    expect(r.retorno).toMatch(/arrastou.*60.*57/);
  });
  it('parar de bater no silêncio não vale nota', () => {
    const r = avaliar(tocar((p) => (p.vez === null ? 0 : null)));
    expect(r).toMatchObject({ nota: 0, bpmSemClique: null, voltas: [null, null] });
    expect(r.retorno).toMatch(/continue batendo/i);
    expect(avaliar([])).toMatchObject({ nota: 0, bpmSemClique: null });
  });
  it('bater no dobro da velocidade desconta', () => {
    const r = avaliar(pulsos.flatMap((_, i) => [INICIO + i * 1000, INICIO + i * 1000 + 500]));
    expect(r.nota).toBeLessThan(60);
    expect(r.retorno).toMatch(/uma batida por tempo/i);
  });
  it('balançar para os dois lados não é correr nem arrastar', () => {
    const r = avaliar(tocar((p, i) => (p.vez === null ? 0 : i % 2 ? 110 : -110)));
    expect(r.retorno).toMatch(/balançou/);
  });
});
