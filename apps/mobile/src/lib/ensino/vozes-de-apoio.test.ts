import { describe, expect, it } from 'vitest';
import { fraseDoPasso, sonsComAsVozes, VOZES_DE_APOIO, vozesDosAcordes } from './vozes-de-apoio';

const DIFICEIS = ['C9', 'F7M(9)', 'G13', 'Bbm7(b5)', 'E7(#9)', 'Asus4', 'Caug', 'Bdim7', 'C5', 'Ab/C', 'C6(9)', 'F#m7', 'Db'];

describe('vozesDosAcordes', () => {
  it('três vozes, do grave ao agudo, dentro de uma oitava', () => {
    for (const vozes of vozesDosAcordes(DIFICEIS, 'agudas')) {
      expect(vozes).toHaveLength(VOZES_DE_APOIO.length);
      expect(vozes[1]).toBeGreaterThan(vozes[0]!);
      expect(vozes[2]).toBeGreaterThan(vozes[1]!);
      expect(vozes[2]! - vozes[0]!).toBeLessThanOrEqual(12);
    }
  });
  it('nenhuma voz sai do lugar em que se canta sem forçar', () => {
    const todas = vozesDosAcordes([...DIFICEIS, ...DIFICEIS].reverse(), 'agudas').flat();
    expect(Math.min(...todas)).toBeGreaterThanOrEqual(59);
    expect(Math.max(...todas)).toBeLessThanOrEqual(74);
  });
  it('de um acorde comum para outro, cada voz anda no máximo dois tons', () => {
    const v = vozesDosAcordes(['G', 'D', 'Em', 'C', 'G', 'C', 'Am', 'D'], 'agudas');
    v.slice(1).forEach((agora, i) => agora.forEach((n, k) => expect(Math.abs(n - v[i]![k]!)).toBeLessThanOrEqual(4)));
  });
  it('acorde repetido não mexe ninguém, e as vozes graves cantam o mesmo uma oitava abaixo', () => {
    const [a, b] = vozesDosAcordes(['C', 'C'], 'agudas');
    expect(a).toEqual(b);
    expect(vozesDosAcordes(['C', 'F'], 'graves')).toEqual(vozesDosAcordes(['C', 'F'], 'agudas').map((v) => v.map((n) => n - 12)));
  });
  it('com quatro notas ou mais, fica quem dá a cor do acorde', () => {
    const classes = vozesDosAcordes(['G7'], 'agudas')[0]!.map((n) => n % 12);
    expect(classes).toEqual(expect.arrayContaining([11, 5]));
  });
  it('não põe duas vozes a meio tom uma da outra nos acordes comuns do louvor', () => {
    for (const [v] of ['C7M', 'Bb7M', 'F7M(9)', 'C9', 'Am7', 'G7', 'D4', 'E7', 'F#m7', 'G/B'].map((a) => vozesDosAcordes([a], 'agudas')))
      expect(Math.min(v![1]! - v![0]!, v![2]! - v![1]!)).toBeGreaterThan(1);
  });
});

it('diz como a voz anda até a próxima nota', () => {
  expect([0, 1, -2, 3, -4, 5].map((d) => fraseDoPasso(60, 60 + d))).toEqual(['fica', 'sobe meio tom', 'desce 1 tom', 'sobe 1 tom e meio', 'desce 2 tons', 'sobe 2 tons e meio']);
});

it('ouvir todas, só a minha, ou todas menos a minha', () => {
  const vozes = [60, 64, 67];
  const cantadas = (quem: 'todas' | 'minha' | 'outras') => sonsComAsVozes('C', vozes, 1, 60, '4/4', quem).slice(-3).filter((s) => 'nota' in s && s.dura > 3).map((s) => ('nota' in s ? s.nota : 0));
  expect(cantadas('todas')).toEqual([60, 64, 67]);
  expect(cantadas('minha')).toEqual([64]);
  expect(cantadas('outras')).toEqual([60, 67]);
});
