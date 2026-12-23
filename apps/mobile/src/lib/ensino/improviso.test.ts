import { expect, it } from 'vitest';
import { lerAcorde } from '../musicas/acorde';
import { caminhosDoTom, notasParaDescansar, contagemDe, sonsDoCompasso, TEMPOS } from './improviso';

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
  expect(notas.every((n) => n.em + n.dura <= TEMPOS['4/4'])).toBe(true);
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

it('em 3/4 e em 6/8 a levada muda e nada passa do fim do compasso', () => {
  const quando = (compasso: '3/4' | '6/8', peca: string) => sonsDoCompasso('G', 60, compasso).flatMap((s) => ('peca' in s && s.peca === peca ? [Number(s.em.toFixed(2))] : []));
  expect([quando('3/4', 'bumbo'), quando('3/4', 'caixa'), quando('3/4', 'chimbal')]).toEqual([[0], [1, 2], [0, 0.5, 1, 1.5, 2, 2.5]]);
  expect([quando('6/8', 'bumbo'), quando('6/8', 'caixa'), quando('6/8', 'chimbal')]).toEqual([[0], [1], [0, 0.33, 0.67, 1, 1.33, 1.67]]);
  for (const compasso of ['3/4', '6/8'] as const) {
    for (const s of sonsDoCompasso('G', 60, compasso)) expect(s.em + ('dura' in s ? s.dura : 0)).toBeLessThanOrEqual(TEMPOS[compasso]);
  }
});

it('a contagem tem compassos inteiros, e nunca só dois cliques', () => {
  expect((['4/4', '3/4', '6/8'] as const).map(contagemDe)).toEqual([4, 3, 4]);
});

it('a banda sai de cena no instrumento da pessoa, e o resto fica igual', () => {
  for (const compasso of ['4/4', '3/4', '6/8'] as const) {
    const inteira = sonsDoCompasso('G', 80, compasso);
    const quem = (s: (typeof inteira)[number]) => ('peca' in s ? 'bateria' : s.nota < 41 ? 'baixo' : 'acordes');
    expect(new Set(inteira.map(quem))).toEqual(new Set(['bateria', 'baixo', 'acordes']));
    for (const fora of ['bateria', 'baixo', 'acordes'] as const) {
      expect([fora, sonsDoCompasso('G', 80, compasso, fora)]).toEqual([fora, inteira.filter((s) => quem(s) !== fora)]);
    }
  }
});
