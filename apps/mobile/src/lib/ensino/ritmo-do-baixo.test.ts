import { describe, expect, it } from 'vitest';
import { type MusicaComBaixo, ritmosDoBaixo } from './ritmo-do-baixo';

const T = 0.6;
/** Um desenho por compasso: "x" é nota do baixo, "o" é nota junto com o bumbo, "b" é só o bumbo. */
function ouvida(partes: [nome: string, desenhos: string[]][], tocaBaixo = 0.9): MusicaComBaixo {
  const todos = partes.flatMap(([, d]) => d);
  const onde = (letras: string) => todos.flatMap((d, i) => [...d].flatMap((c, k) => (letras.includes(c) ? [{ em: 1 + i * 4 * T + (k / d.length) * 4 * T + (k % 3 ? 0.018 : -0.015) }] : [])));
  let antes = 0;
  return {
    bpm: 100, tempos: 4,
    compassos: todos.map((_, i) => ({ em: 1 + i * 4 * T, ate: 1 + (i + 1) * 4 * T, acordes: [{ nome: i % 2 ? 'D' : 'G' }] })),
    partes: partes.map(([nome, d]) => ({ nome, compasso: (antes += d.length) - d.length, compassos: d.length, tocam: { bateria: 0.9, baixo: tocaBaixo } })),
    baixo: onde('xo'), bateria: onde('ob').map((t) => ({ ...t, peca: 'bumbo' as const, forca: 1 })),
  };
}
const tempos = (m: MusicaComBaixo) => ritmosDoBaixo(m).map((r) => r.batida.golpes.map((g) => g.tempo));

describe('o ritmo do baixo em cada parte da gravação', () => {
  it('é o que se repete, sem a nota a mais de um compasso só, com os acordes da parte', () => {
    const [r] = ritmosDoBaixo(ouvida([['Verso', ['o..xo...', 'o..xo...', 'ox.xo...', 'o..xo...']]]));
    expect(r!.batida).toMatchObject({ instrumentos: ['baixo'], compasso: '4/4', tempos: 4, bpmAte: 100, golpes: [{ tempo: 0 }, { tempo: 1.5 }, { tempo: 2 }] });
    expect(r!.batida.golpes.every((g) => g.peca === undefined)).toBe(true);
    expect(r!.nomes).toEqual(['Verso']);
    expect(r!.acordes).toEqual([{ nome: 'Verso', acordes: 'G D' }]);
  });
  it('uma nota longa por compasso também é um ritmo', () => expect(tempos(ouvida([['Verso', ['o.......', 'o.......', 'o.......']]]))).toEqual([[0]]));
  it('uma nota perdida entre os tempos não faz a parte virar 6/8', () => {
    const m = ouvida([['Verso', ['x.x.x.x.', 'x.x.x.x.', 'x.x.x.x.', 'x.x.x.x.']]]);
    expect(ritmosDoBaixo({ ...m, baixo: [...m.baixo!, { em: 1 + 4 * T + T / 3 }].sort((a, b) => a.em - b.em) })[0]!.batida.compasso).toBe('4/4');
  });
  it('partes com o mesmo ritmo ficam juntas', () => {
    const r = ritmosDoBaixo(ouvida([['Verso', ['x...x...', 'x...x...']], ['Refrão', ['xxxxxxxx', 'xxxxxxxx']], ['Ponte', ['x...x...', 'x...x...']]]));
    expect(r.map((x) => x.nomes)).toEqual([['Verso', 'Ponte'], ['Refrão']]);
  });
  it('conta quantas notas caem com o bumbo', () => {
    expect(ritmosDoBaixo(ouvida([['Verso', ['o...o...', 'o...o...', 'o...o...', 'o...o...']]]))[0]!.comBumbo).toBe(1);
    expect(ritmosDoBaixo(ouvida([['Verso', ['o.x.o.x.', 'o.x.o.x.', 'o.x.o.x.']]]))[0]!.comBumbo).toBeCloseTo(0.5);
    expect(ritmosDoBaixo({ ...ouvida([['Verso', ['o...o...', 'o...o...', 'o...o...', 'o...o...']]]), bateria: null })[0]!.comBumbo).toBeNull();
  });
  it('sem baixo ou sem repetição, não inventa', () => {
    expect(tempos(ouvida([['Verso', ['o...o...', 'o...o...']]], 0.1))).toEqual([]);
    expect(tempos(ouvida([['Verso', ['x.......', '...x....', '.....x..', '.......x']]]))).toEqual([]);
    expect(ritmosDoBaixo({ ...ouvida([['Verso', ['x.......', 'x.......']]]), baixo: null })).toEqual([]);
  });
});
