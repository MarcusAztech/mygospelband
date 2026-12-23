import type { Parte } from '@mgb/escuta';
import { describe, expect, it } from 'vitest';
import { dividirParte, juntarPartes, levarPartes } from './partes';

const compassos = Array.from({ length: 12 }, (_, i) => ({ em: 1 + i * 2, ate: 3 + i * 2, acordes: [] }));
const tocam = (voz: number) => ({ voz, bateria: 1, baixo: 1, outros: 1 });
const parte = (nome: string, grupo: number, compasso: number, quantos: number, voz: number | null = null): Parte =>
  ({ nome, grupo, compasso, compassos: quantos, em: 1 + compasso * 2, ate: 1 + (compasso + quantos) * 2, tocam: voz === null ? null : tocam(voz) });
const partes = [parte('Parte A', 0, 0, 8), parte('Refrão', 1, 8, 4)];
const curto = (l: Parte[]) => l.map((p) => `${p.nome} ${p.compasso}+${p.compassos} ${p.em}-${p.ate}`);

describe('as partes que a pessoa dividiu ou juntou', () => {
  it('divide no compasso escolhido, e a nova ganha um nome livre', () => {
    const r = dividirParte(partes, compassos, 0, 4);
    expect(curto(r)).toEqual(['Parte A 0+4 1-9', 'Parte B 4+4 9-17', 'Refrão 8+4 17-25']);
    expect(new Set(r.map((p) => p.grupo)).size).toBe(3);
    expect(curto(dividirParte(r, compassos, 2, 10)).at(-1)).toBe('Parte C 10+2 21-25');
  });
  it('não divide no primeiro compasso nem fora da parte', () => {
    expect(dividirParte(partes, compassos, 0, 0)).toBe(partes);
    expect(dividirParte(partes, compassos, 0, 9)).toBe(partes);
  });
  it('junta com a de antes, que fica com o nome, e quem toca é a média das duas', () => {
    const r = juntarPartes([parte('Verso', 0, 0, 6, 1), parte('Ponte', 1, 6, 2, 0), parte('Final', 2, 8, 4, 0)], 1);
    expect(curto(r)).toEqual(['Verso 0+8 1-17', 'Final 8+4 17-25']);
    expect(r[0]!.tocam!.voz).toBeCloseTo(0.75);
    expect(juntarPartes(partes, 0)).toBe(partes);
  });
  it('leva as divisões para a conta nova da mesma gravação, com o que ela sabe de quem toca', () => {
    // "Parte A" é provisório e ganha o nome da conta nova. O dobro de compassos, um pouco fora de lugar.
    const dobro = Array.from({ length: 24 }, (_, i) => ({ em: 1.1 + i, ate: 2.1 + i, acordes: [] }));
    const r = levarPartes(partes, dobro, [{ ...parte('Verso', 0, 0, 0, 1), em: 1, ate: 11 }, { ...parte('Solo', 0, 0, 0, 0), em: 11, ate: 25 }]);
    expect(r.map((p) => [p.nome, p.compasso, p.compassos])).toEqual([['Verso', 0, 16], ['Refrão', 16, 8]]);
    expect(r.map((p) => Math.round(p.tocam!.voz * 10) / 10)).toEqual([0.6, 0]);
    expect(levarPartes(partes, [], [])).toEqual([]);
  });
});
