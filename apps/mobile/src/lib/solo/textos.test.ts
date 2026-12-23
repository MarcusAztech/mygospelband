import type { NotaDoSolo } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { COMECO } from '../ensino/ler-notas';
import { dizerNota, duracaoFalada, pularNota, responderSolo, sinalDaNota } from './textos';

const nota = (extra: Partial<NotaDoSolo> = {}): NotaDoSolo => ({ em: 0, dura: 1, corda: 1, casa: 15, dedo: 3, tecnica: 'palheta', sobe: 0, vibrato: false, ...extra });
const solo = { afinacao: [40, 45, 50, 55, 59, 64] };

describe('o que a tela diz', () => {
  it('descreve a nota inteira', () => {
    expect(dizerNota(nota({ sobe: 2, vibrato: true }))).toBe('1ª corda, casa 15, dedo anelar, bend de um tom e vibrato');
    expect(dizerNota(nota({ casa: 0, dedo: 0 }))).toBe('1ª corda, solta');
    expect(dizerNota(nota({ casa: 12, dedo: 1, tecnica: 'ligado' }), nota())).toContain('pull-off');
  });
  it('usa os sinais da tablatura', () => {
    expect(sinalDaNota(nota({ tecnica: 'ligado' }), nota({ casa: 12 }))).toBe('h');
    expect(sinalDaNota(nota({ tecnica: 'deslize', casa: 12 }), nota())).toBe('\\');
    expect(sinalDaNota(nota({ sobe: 2, vibrato: true }))).toBe('↑1~');
  });
  it('diz a duração', () => { expect([45, 60, 63].map(duracaoFalada)).toEqual(['45 s', '1 min', '1 min 3 s']); });
});

describe('sua vez', () => {
  const notas = [nota({ sobe: 2 }), nota({ casa: 12 }), nota({ casa: 12 })]; // Sol com bend até Lá, Mi, Mi
  it('aceita a nota em qualquer oitava e a chegada do bend', () => {
    for (const tocada of [79, 67, 81]) expect(responderSolo(COMECO, tocada, solo, notas).em).toBe(1);
    expect(responderSolo(COMECO, 80, solo, notas)).toMatchObject({ em: 0, erros: 1 });
  });
  it('a nota de antes ainda soando não é erro, e a repetida vale', () => {
    const e = responderSolo(COMECO, 79, solo, notas);
    expect(responderSolo(e, 81, solo, notas)).toBe(e);
    expect(responderSolo(responderSolo(e, 76, solo, notas), 76, solo, notas).em).toBe(3);
  });
  it('depois do fim nada muda, e pular não conta como acerto', () => {
    const fim = pularNota(pularNota(pularNota(COMECO)));
    expect(fim.deprimeira).toEqual([false, false, false]);
    expect(responderSolo(fim, 76, solo, notas)).toBe(fim);
  });
});
