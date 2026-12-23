import type { Analise, Nota } from '@mgb/escuta';
import { describe, expect, it } from 'vitest';
import { comNotas, desfazerNotas, mudarNota, type NotaMudada, temNotaMudada } from './notas-corrigidas';

const n = (nota: number, em: number, certeza = 0.4): Nota => ({ nota, em, dura: 0.4, certeza });
const a = { solos: [{ em: 10, ate: 12, notas: [n(64, 10), n(67, 10.5), n(69, 11)] }], voz: [n(60, 10), n(62, 10.5)], baixo: null } as unknown as Analise;
const solo = (m: NotaMudada[]) => comNotas(a, m).solos![0]!.notas.map((x) => x.nota);

describe('as notas que a pessoa corrigiu', () => {
  it('sobe, desce e soma as mudanças da mesma nota, só na linha certa', () => {
    const um = mudarNota([], 'solo', 10.5, -1);
    expect(solo(um)).toEqual([64, 66, 69]);
    const dois = mudarNota(um, 'solo', 10.5, 12);
    expect(dois).toHaveLength(1);
    expect(solo(dois)).toEqual([64, 78, 69]);
    expect(comNotas(a, dois).voz).toEqual(a.voz);
    expect(solo([])).toEqual([64, 67, 69]);
  });
  it('a nota conferida deixa de ser dúvida', () => {
    const certas = comNotas(a, mudarNota([], 'solo', 11, 0)).solos![0]!.notas.map((x) => x.certeza);
    expect(certas).toEqual([0.4, 0.4, 1]);
  });
  it('tira a nota, e desfazer traz de volta só o que é daquele pedaço', () => {
    const m = mudarNota(mudarNota(mudarNota([], 'solo', 10, null), 'voz', 10, 2), 'solo', 30, 1);
    expect(solo(m)).toEqual([67, 69]);
    expect(temNotaMudada(m, 'solo', 10, 12)).toBe(true);
    const d = desfazerNotas(m, 'solo', 10, 12);
    expect(solo(d)).toEqual([64, 67, 69]);
    expect(d).toHaveLength(2);
    expect(temNotaMudada(d, 'solo', 10, 12)).toBe(false);
  });
  it('acha a nota ao ouvir de novo, com a hora um pouco diferente', () => {
    expect(solo([{ quem: 'solo', em: 10.52, muda: 2 }])).toEqual([64, 69, 69]);
  });
});
