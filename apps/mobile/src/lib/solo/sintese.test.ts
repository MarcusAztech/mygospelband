import type { NotaDoSolo, Solo } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { alturaDe } from '../ensino/altura';
import { AJUSTE_DO_SOLO } from './ouvido-do-solo';
import { montarBase, sintetizarBase, sintetizarNota, sintetizarSolo } from './sintese';

const TAXA = 44_100;
const nota = (extra: Partial<NotaDoSolo>): NotaDoSolo => ({ em: 0, dura: 1, corda: 1, casa: 12, dedo: 1, tecnica: 'palheta', sobe: 0, vibrato: false, ...extra });
const solo = (notas: NotaDoSolo[], ate: number, extra: Partial<Solo> = {}) => ({
  notas, afinacao: [40, 45, 50, 55, 59, 64], partes: [{ nome: 'x', de: 0, ate }], acordes: [], base: 'dedilhado', compasso: '4/4', ...extra,
}) as unknown as Solo;
const cents = (som: Float32Array, em: number, midi: number) => {
  const f = alturaDe(som.subarray(Math.round(em * TAXA), Math.round(em * TAXA) + 4096), TAXA, { ...AJUSTE_DO_SOLO, minHz: 70 });
  return f === null ? NaN : 1200 * Math.log2(f / (440 * 2 ** ((midi - 69) / 12)));
};
const volume = (som: Float32Array, de: number, ate: number) => Math.sqrt(som.subarray(de * TAXA, ate * TAXA).reduce((s, v) => s + v * v, 0) / ((ate - de) * TAXA));

describe('o som da corda', () => {
  it('sai afinado em todo o braço', () => {
    for (let midi = 40; midi <= 86; midi += 1) expect(Math.abs(cents(sintetizarNota(midi, TAXA), 0.3, midi)), `nota ${midi}`).toBeLessThan(6);
  });
  it('a nota aguda não morre antes da hora, e o ouvido do solo acha todas (a oitava pode trocar)', () => {
    for (let midi = 55; midi <= 88; midi += 1) {
      const som = sintetizarNota(midi, TAXA);
      for (const em of [0.08, 0.4, 0.7]) {
        const f = alturaDe(som.subarray(Math.round(em * TAXA), Math.round(em * TAXA) + 4096), TAXA, AJUSTE_DO_SOLO);
        expect(f && Math.round(69 + 12 * Math.log2(f / 440)) % 12, `nota ${midi} aos ${em} s`).toBe(midi % 12);
      }
    }
  });
  it('o bend chega na nota certa', () => {
    const som = sintetizarSolo(solo([nota({ casa: 15, sobe: 2 })], 1), 1, TAXA);
    expect(Math.abs(cents(som, 0.5, 81))).toBeLessThan(6);
  });
  it('o ligado e o deslize mudam a nota com a corda soando', () => {
    for (const tecnica of ['ligado', 'deslize'] as const) {
      const som = sintetizarSolo(solo([nota({}), nota({ em: 1, casa: 15, tecnica })], 2), 0.6, TAXA);
      expect(Math.abs(cents(som, 0.3, 76))).toBeLessThan(6);
      expect(Math.abs(cents(som, 0.85, 79))).toBeLessThan(8);
    }
  });
  it('mais devagar não muda o tom', () => {
    const uma = solo([nota({})], 1);
    expect(Math.abs(cents(sintetizarSolo(uma, 0.5, TAXA), 0.2, 76) - cents(sintetizarSolo(uma, 1, TAXA), 0.2, 76))).toBeLessThan(3);
  });
  it('o harmônico soa duas oitavas acima da casa', () => {
    const som = sintetizarSolo(solo([nota({ corda: 4, casa: 2, tecnica: 'harmonico' })], 1), 1, TAXA);
    expect(Math.abs(cents(som, 0.15, 76))).toBeLessThan(12);
  });
  it('nunca estoura nem vira número inválido, e a pausa fica em silêncio', () => {
    const som = sintetizarSolo(solo([nota({}), nota({ em: 3 })], 4), 1, TAXA);
    expect(som.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.81)).toBe(true);
    expect(volume(som, 2, 2.9)).toBeLessThan(volume(som, 0, 0.9) / 50);
  });
});

describe('a base', () => {
  const acordes = [{ nome: 'G', em: 0, dura: 6 }, { nome: 'D7', em: 6, dura: 6 }];
  it('o dedilhado começa no baixo e fica nas notas do acorde', () => {
    const sons = montarBase({ acordes, base: 'dedilhado', compasso: '6/8' });
    expect(sons.filter((s) => s.em < 6)).toHaveLength(6);
    expect(sons[0]!.midi).toBe(43);
    for (const s of sons) expect(s.em < 6 ? [7, 11, 2] : [2, 6, 9, 0]).toContain(s.midi! % 12);
  });
  it('o rock tem caixa no 2 e no 4', () => {
    const sons = montarBase({ acordes: [{ nome: 'Em', em: 0, dura: 4 }], base: 'rock', compasso: '4/4' });
    expect(sons.filter((s) => s.peca === 'caixa').map((s) => s.em)).toEqual([1, 3]);
  });
  it('vira som sem estourar', () => {
    const som = sintetizarBase(solo([nota({})], 12, { acordes, compasso: '6/8' }), 0.3, TAXA);
    expect(som.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.81)).toBe(true);
    expect(volume(som, 0, 3)).toBeGreaterThan(0.02);
  });
});
