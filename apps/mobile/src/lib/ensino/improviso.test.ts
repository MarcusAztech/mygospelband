import { describe, expect, it } from 'vitest';
import { lerAcorde } from '../musicas/acorde';
import { caminhosDoTom, notasParaDescansar, classesParaDescansar, contagemDe, sonsDoCompasso, TEMPOS, compassoDaBandaEm, compassoNoInstante, type CompassoDaBanda, type JeitoDaBanda, jeitosDe, MAIS_RAPIDO } from './improviso';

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

it('sem subir, os compassos têm todos o mesmo tamanho', () => {
  const plano = { bpm: 60, sobe: 0, porVolta: 4, tempos: 4 };
  expect([0, 1, 4, 9].map((n) => compassoDaBandaEm(plano, n))).toEqual([0, 4, 16, 36].map((em) => ({ em, bpm: 60 })));
});

it('subindo, cada volta inteira fica mais rápida e emenda na anterior', () => {
  const plano = { bpm: 60, sobe: 60, porVolta: 2, tempos: 4 };
  // Primeira volta: dois compassos de 4 s. Segunda, a 120: dois de 2 s.
  expect([0, 1, 2, 3].map((n) => compassoDaBandaEm(plano, n))).toEqual([{ em: 0, bpm: 60 }, { em: 4, bpm: 60 }, { em: 8, bpm: 120 }, { em: 10, bpm: 120 }]);
});

it('para de subir no limite, e quem já começou acima dele não é freado', () => {
  expect(compassoDaBandaEm({ bpm: 100, sobe: 5, porVolta: 1, tempos: 4 }, 500).bpm).toBe(MAIS_RAPIDO);
  expect(compassoDaBandaEm({ bpm: MAIS_RAPIDO + 20, sobe: 5, porVolta: 1, tempos: 4 }, 500).bpm).toBe(MAIS_RAPIDO + 20);
});

it('acha o compasso que soa em cada instante', () => {
  for (const sobe of [0, 5]) {
    const plano = { bpm: 65, sobe, porVolta: 3, tempos: 3 };
    for (const n of [0, 1, 2, 3, 7, 80, 200]) {
      const { em } = compassoDaBandaEm(plano, n);
      const fim = compassoDaBandaEm(plano, n + 1).em;
      expect([sobe, n, compassoNoInstante(plano, em + 0.001), compassoNoInstante(plano, fim - 0.001)]).toEqual([sobe, n, n, n]);
    }
    expect(compassoNoInstante(plano, -0.5)).toBe(-1);
  }
});

describe('limite do andamento', () => {
  it('quem pede um limite menor não passa dele', () => {
    const plano = { bpm: 66, sobe: 5, porVolta: 1, tempos: 4, ate: 72 };
    expect([0, 1, 2, 9].map((n) => compassoDaBandaEm(plano, n).bpm)).toEqual([66, 71, 72, 72]);
  });
});

describe('o jeito da banda', () => {
  const quando = (jeito: JeitoDaBanda, compasso: CompassoDaBanda, peca: string) =>
    sonsDoCompasso('G', 60, compasso, null, jeito).flatMap((s) => ('peca' in s && s.peca === peca ? [Number(s.em.toFixed(2))] : []));
  const baixo = (jeito: JeitoDaBanda, compasso: CompassoDaBanda) => sonsDoCompasso('G', 60, compasso, null, jeito).flatMap((s) => ('nota' in s && s.nota < 41 ? [Number(s.em.toFixed(2))] : []));
  it('a calma não tem caixa e marca só os tempos; a larga põe a caixa no 3; a animada tem bumbo em todo tempo', () => {
    expect([quando('calma', '4/4', 'caixa'), quando('calma', '4/4', 'chimbal')]).toEqual([[], [0, 1, 2, 3]]);
    expect([quando('larga', '4/4', 'bumbo'), quando('larga', '4/4', 'caixa')]).toEqual([[0], [2]]);
    expect(quando('animada', '4/4', 'bumbo')).toEqual([0, 1, 2, 3]);
  });
  it('sem dizer o jeito, ou com um que o compasso não tem, toca o comum', () => {
    expect(sonsDoCompasso('G', 60, '6/8')).toEqual(sonsDoCompasso('G', 60, '6/8', null, 'comum'));
    expect(jeitosDe('6/8')).not.toContain('larga');
    expect(sonsDoCompasso('G', 60, '6/8', null, 'larga')).toEqual(sonsDoCompasso('G', 60, '6/8'));
  });
  it('em todos, o baixo começa com o bumbo, nada passa do compasso e uma nota do baixo não cobre a outra', () => {
    for (const compasso of ['4/4', '3/4', '6/8'] as const) for (const jeito of jeitosDe(compasso)) {
      expect([compasso, jeito, quando(jeito, compasso, 'bumbo').every((t) => baixo(jeito, compasso).includes(t))]).toEqual([compasso, jeito, true]);
      const graves = sonsDoCompasso('G', 60, compasso, null, jeito).flatMap((s) => ('nota' in s && s.nota < 41 ? [s] : []));
      graves.forEach((s, i) => expect(s.em + s.dura).toBeLessThanOrEqual(graves[i + 1]?.em ?? TEMPOS[compasso]));
    }
  });
});

describe('dois acordes no mesmo compasso', () => {
  const notas = (acorde: string, compasso: CompassoDaBanda, jeito: JeitoDaBanda) => sonsDoCompasso(acorde, 60, compasso, 'bateria', jeito).flatMap((s) => ('nota' in s ? [s] : []));
  it('o baixo e os acordes trocam no meio, mesmo quando a levada só marca o começo', () => {
    const baixo = notas('G_C', '4/4', 'calma').filter((s) => s.volume > 0.1);
    expect(baixo.map((s) => [s.nota % 12, s.em])).toEqual([[7, 0], [0, 2]]);
    const acordes = notas('G_C', '4/4', 'calma').filter((s) => s.volume < 0.1);
    expect(new Set(acordes.map((s) => s.em))).toEqual(new Set([0, 2]));
    for (const s of [...baixo, ...acordes]) expect(s.em + s.dura).toBeLessThanOrEqual(s.em < 2 ? 2 : 4);
  });
  it('a bateria não muda por causa do acorde', () => {
    const pecas = (a: string) => sonsDoCompasso(a, 60, '6/8').filter((s) => 'peca' in s);
    expect(pecas('G_C')).toEqual(pecas('G'));
  });
});

it('as mesmas notas de descanso, para acender no desenho da escala', () => {
  expect(classesParaDescansar('D', [7, 9, 11, 0, 2, 4, 6])).toEqual([2, 6, 9]);
  expect(classesParaDescansar('D', [7, 9, 11, 2, 4])).toEqual([2, 9]);
});
