import { aneisNoPalco, CenaLuz, coresNoPalco, CORES_LUZ } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { cenaDaParte, cenaSugerida, msDoPulso, resumoCena } from './luz';

describe('luz do palco', () => {
  it('nunca passa de 2 piscadas por segundo, em nenhum andamento', () => {
    for (let bpm = 30; bpm <= 300; bpm++) expect(msDoPulso(bpm)).toBeGreaterThanOrEqual(500);
    expect(msDoPulso(60)).toBe(1000);
    expect(msDoPulso(140)).toBeCloseTo(857.14, 1);
  });

  it('sugere uma cena válida para qualquer parte, e o refrão mais forte que o verso', () => {
    for (const parte of ['Introdução', 'Verso', 'Pré-refrão', 'Refrão', 'Ponte', 'Instrumental', 'Ministração', 'Final', 'Solo do João']) {
      for (const bpm of [null, 60, 130]) expect(CenaLuz.safeParse(cenaSugerida(parte, bpm)).success).toBe(true);
    }
    expect(cenaSugerida('Refrão', 70).intensidade).toBeGreaterThan(cenaSugerida('Verso', 70).intensidade);
    expect(cenaSugerida('Pré-refrão', 70)).not.toEqual(cenaSugerida('Refrão', 70));
  });

  it('divide as duas cores pela posição de cada luz, sem depender da ordem do cadastro', () => {
    const { azul, ambar } = CORES_LUZ;
    const fila = [0.9, 0.1, 0.5, 0.3, 0.7].map((x) => ({ x, y: 0.2 }));
    const com = (desenho: CenaLuz['desenho'], pontos: Parameters<typeof coresNoPalco>[1] = fila) => coresNoPalco({ cores: ['azul', 'ambar'], desenho }, pontos);
    expect(com(undefined)).toEqual([azul, azul, azul, ambar, ambar]);
    expect(com('centro')).toEqual([azul, azul, ambar, azul, azul]);
    expect(com('degrade').slice(0, 2)).toEqual([ambar, azul]);
    expect(com('altura', [{ x: 0, y: 0.8 }, { x: 0.5, y: 0.1 }, { x: 1, y: 0.8 }])).toEqual([ambar, azul, ambar]);
    // Desenho que não cabe no palco: as duas cores continuam aparecendo.
    expect(new Set(com('altura')).size).toBe(2);
    expect(new Set(com('centro', [{ x: 0.1, y: 0 }, { x: 0.9, y: 0 }])).size).toBe(2);
    expect(com('centro', [null, null, null])).toEqual([azul, ambar, azul]);
    expect(aneisNoPalco([...fila, null])).toEqual([2, 2, 0, 1, 1, 0]);
    expect(aneisNoPalco([{ x: 0.4, y: 0 }])).toEqual([0]);
  });

  it('a cena escolhida vale mais que a sugerida', () => {
    const cena: CenaLuz = { cores: ['verde'], intensidade: 10, movimento: 'parado', transicaoSegundos: 0 };
    expect(cenaDaParte({ parte: 'Refrão', vezes: 1, cena }, 70)).toBe(cena);
    expect(resumoCena(cena)).toBe('Verde · 10% · Parado · troca na hora');
    expect(resumoCena({ ...cena, cores: ['ambar', 'branco'], transicaoSegundos: 2 })).toBe('Âmbar e branco · 10% · Parado · troca em 2 s');
  });
});
