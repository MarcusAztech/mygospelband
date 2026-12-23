import { expect, it } from 'vitest';
import { lerAcorde } from '../musicas/acorde';
import { caminhosDoTom, notasParaDescansar, sonsDoCompasso, TEMPOS } from './improviso';

it('leva os caminhos para o tom, com os nomes que ele usa', () => {
  expect(caminhosDoTom('C')[0]).toEqual(['C', 'G', 'Am', 'F']);
  expect(caminhosDoTom('G')[0]).toEqual(['G', 'D', 'Em', 'C']);
  expect(caminhosDoTom('Eb')[0]).toEqual(['Eb', 'Bb', 'Cm', 'Ab']);
  expect(caminhosDoTom('Am')[0]).toEqual(['Am', 'F', 'C', 'G']);
  expect(caminhosDoTom('F#m')[0]).toEqual(['F#m', 'D', 'A', 'E']);
});

it('em todos os tons, os acordes só têm notas da escala', () => {
  const maior = [0, 2, 4, 5, 7, 9, 11], menor = [0, 2, 3, 5, 7, 8, 10];
  for (const r of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B', 'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']) {
    const escala = (r.endsWith('m') ? menor : maior).map((i) => (lerAcorde(r)!.raiz + i) % 12);
    for (const acorde of caminhosDoTom(r).flat()) {
      const a = lerAcorde(acorde)!;
      expect([r, acorde, a.intervalos.filter((i) => !escala.includes((a.raiz + i) % 12))]).toEqual([r, acorde, []]);
    }
  }
});

it('em toda pentatônica sobra onde descansar em cada acorde', () => {
  for (const [tom, graus] of [['C', [0, 2, 4, 7, 9]], ['Am', [9, 0, 2, 4, 7]]] as const) {
    for (const acorde of caminhosDoTom(tom).flat()) expect([acorde, notasParaDescansar(acorde, [...graus])]).toEqual([acorde, expect.stringMatching(/\S/)]);
  }
});

it('cada compasso tem o acorde inteiro, o baixo grave e a levada, tudo dentro dele', () => {
  const sons = sonsDoCompasso('Em', 60);
  const notas = sons.flatMap((s) => ('nota' in s ? [s] : []));
  expect(new Set(notas.map((n) => n.nota % 12))).toEqual(new Set([4, 7, 11]));
  expect(Math.min(...notas.map((n) => n.nota))).toBe(28);
  expect(notas.every((n) => n.em + n.dura <= TEMPOS)).toBe(true);
  const quando = (peca: string) => sons.flatMap((s) => ('peca' in s && s.peca === peca ? [s.em] : []));
  expect([quando('bumbo'), quando('caixa'), quando('chimbal')]).toEqual([[0, 2], [1, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]]);
  expect(Math.max(...sonsDoCompasso('Em', 120).map((s) => s.em))).toBe(1.75);
});

it('diz em que notas descansar em cada acorde', () => {
  const sol = [7, 9, 11, 0, 2, 4, 6];
  expect(notasParaDescansar('D', sol)).toBe('Ré, Fá# ou Lá');
  expect(notasParaDescansar('Cm', [0, 2, 3, 5, 7, 8, 10])).toBe('Dó, Mi♭ ou Sol');
  // Na pentatônica de Sol não tem Fá#: a dica só fala do que está no desenho.
  expect(notasParaDescansar('D', [7, 9, 11, 2, 4])).toBe('Ré ou Lá');
});
