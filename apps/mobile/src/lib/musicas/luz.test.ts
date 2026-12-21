import { CenaLuz } from '@mgb/contratos';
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

  it('a cena escolhida vale mais que a sugerida', () => {
    const cena: CenaLuz = { cores: ['verde'], intensidade: 10, movimento: 'parado', transicaoSegundos: 0 };
    expect(cenaDaParte({ parte: 'Refrão', vezes: 1, cena }, 70)).toBe(cena);
    expect(resumoCena(cena)).toBe('Verde · 10% · Parado · troca na hora');
    expect(resumoCena({ ...cena, cores: ['ambar', 'branco'], transicaoSegundos: 2 })).toBe('Âmbar e branco · 10% · Parado · troca em 2 s');
  });
});
