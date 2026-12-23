import { describe, expect, it } from 'vitest';
import { partesDaBatida } from './batidas';
import { type BateriaOuvida, levadaOuvida, levadasOuvidas } from './levada-ouvida';

const T = 0.6;
/** Um desenho por compasso, com um passo por letra: "B.h.C.h." (B bumbo, C caixa, h chimbal, P prato, X bumbo e chimbal, Y caixa e chimbal). */
const PECAS: Record<string, BateriaOuvida['toques'][number]['peca'][]> = { B: ['bumbo'], C: ['caixa'], h: ['chimbal'], P: ['prato', 'bumbo'], X: ['bumbo', 'chimbal'], Y: ['caixa', 'chimbal'] };
function ouvida(desenhos: string[], tempos = 4): BateriaOuvida {
  const dura = tempos * T;
  return {
    bpm: 100, tempos, compassos: desenhos.map((_, i) => ({ em: 1 + i * dura, ate: 1 + (i + 1) * dura })),
    partes: [{ nome: 'Verso', compasso: 0, compassos: desenhos.length }],
    // Gente não bate no lugar exato: um pouco antes, um pouco depois.
    toques: desenhos.flatMap((d, i) => [...d].flatMap((c, k) => (PECAS[c] ?? []).map((peca) => ({ em: 1 + i * dura + (k / d.length) * dura + (k % 3 ? 0.018 : -0.015), peca, forca: 1 })))),
  };
}
const escrita = (l: ReturnType<typeof levadaOuvida>) => l && l.batida.golpes.map((g) => `${Math.round(g.tempo * 100) / 100}${g.peca![0]}`).join(' ');

describe('a levada de uma parte da gravação', () => {
  it('é o que se repete na maioria dos compassos, e diz onde a bateria sai dela', () => {
    const l = levadaOuvida(ouvida(['PhYhXhYh', 'XhYhXhYh', 'XhYhXBYh', 'XhYhCCCC']), 0)!;
    expect(escrita(l)).toBe('0b 0c 0.5c 1c 1c 1.5c 2b 2c 2.5c 3c 3c 3.5c');
    expect(l.batida).toMatchObject({ compasso: '4/4', tempos: 4 });
    expect(l.fora).toEqual([4]);
  });
  it('enxerga a semicolcheia', () => {
    expect(escrita(levadaOuvida(ouvida(['X.h.Y.hBX.h.Y.h.', 'X.h.Y.hBX.h.Y.h.', 'X.h.Y.hBX.h.Y.h.']), 0))).toContain('1.75b');
  });
  it('tempo dividido em três vira 6/8, de dois em dois tempos quando a levada se repete neles', () => {
    const l = levadaOuvida(ouvida(['X.hY.hX.hY.h', 'X.hY.hX.hY.h', 'X.hY.hX.hY.h']), 0)!;
    expect(l.batida).toMatchObject({ compasso: '6/8', tempos: 2 });
    expect(escrita(l)).toBe('0b 0c 0.67c 1c 1c 1.67c');
  });
  it('três por quatro também', () => expect(levadaOuvida(ouvida(['XhChCh', 'XhChCh'], 3), 0)!.batida).toMatchObject({ compasso: '3/4', tempos: 3 }));
  it('sem repetição, com bateria só num compasso ou parada, não inventa', () => {
    expect(levadaOuvida(ouvida(['X.......', '..C.....', '.....B..', '...h....']), 0)).toBeNull();
    expect(levadaOuvida(ouvida(['XhYhXhYh', '........', '........']), 0)).toBeNull();
    expect(levadaOuvida(ouvida(['XhYhXhYh', 'XhYhXhYh'], 5), 0)).toBeNull();
  });
  it('tambor não vira caixa: conta como saída, e a parte que vai nele avisa', () => {
    const base = ouvida(['XhYhXhYh', 'XhYhXhYh', 'XhYhXhYh', 'XhYhXh..']);
    const tambor = (em: number) => ({ em, peca: 'caixa' as const, forca: 1, tom: 'surdo' as const });
    const vira = levadaOuvida({ ...base, toques: [...base.toques, ...[3, 3.25, 3.5, 3.75].map((t) => tambor(1 + (3 * 4 + t) * T))] }, 0)!;
    expect(vira.fora).toEqual([4]);
    expect(vira.tambores).toBe(false);
    const nele = levadaOuvida({ ...base, toques: [...base.toques, ...[0, 1, 2, 3].map((c) => tambor(1 + (c * 4 + 2.5) * T))] }, 0)!;
    expect(escrita(nele)).not.toContain('2.5c 2.5c');
    expect(nele.batida.golpes.filter((g) => g.tempo === 2.5).map((g) => g.peca)).toEqual(['chimbal']);
    expect(nele.tambores).toBe(true);
  });
  it('diz se a mão do chimbal parece ir na condução ou no chimbal aberto', () => {
    const base = ouvida(['XhYhXhYh', 'XhYhXhYh', 'XhYhXhYh']);
    const com = (soa: number | undefined, quantos = 99) => levadaOuvida({ ...base, toques: base.toques.map((t, i) => (t.peca === 'chimbal' && i < quantos ? { ...t, soa } : t)) }, 0)!.mao;
    expect([com(0.1), com(0.35), com(0.7), com(undefined), com(0.7, 5)]).toEqual([null, 'conducao', 'aberto', null, null]);
  });
  it('compasso incompleto na ponta não conta', () => {
    const o = ouvida(['XhYhXhYh', 'XhYhXhYh', 'XhYhXhYh']);
    const meio = { ...o, compassos: [{ em: 1 - 2 * T, ate: 1 }, ...o.compassos], partes: [{ nome: 'Verso', compasso: 0, compassos: 4 }] };
    expect(escrita(levadaOuvida(meio, 0))).toBe(escrita(levadaOuvida(o, 0)));
    expect(levadaOuvida(meio, 0)!.fora).toEqual([]);
  });
});

it('partes com a mesma levada aparecem uma vez, com todos os nomes', () => {
  const o = ouvida(['XhYhXhYh', 'XhYhXhYh', 'X...C...', 'X...C...', 'XhYhXhYh', 'XhYhXhYh']);
  const partes = [{ nome: 'Verso', compasso: 0, compassos: 2 }, { nome: 'Ponte', compasso: 2, compassos: 2 }, { nome: 'Refrão', compasso: 4, compassos: 2 }];
  expect(levadasOuvidas({ ...o, partes }).map((l) => l.nomes)).toEqual([['Verso', 'Refrão'], ['Ponte']]);
  // O mesmo nome com outra levada diz onde começa.
  expect(levadasOuvidas({ ...o, partes: partes.map((p) => ({ ...p, nome: 'Verso' })) }).map((l) => l.nomes)).toEqual([['Verso'], ['Verso, compasso 3']]);
});

it('levada de dois compassos de 6/8 toca inteira, sem chamar o segundo de virada', () => {
  const l = levadaOuvida(ouvida(['X.hY.hX.BY.h', 'X.hY.hX.BY.h']), 0)!;
  expect(l.batida.tempos).toBe(4);
  expect(partesDaBatida(l.batida)).toEqual([]);
});

it('chimbal seguido que some só debaixo da caixa estava lá; o que só bate entre os tempos fica como está', () => {
  const chimbal = (desenho: string) => levadaOuvida(ouvida([desenho, desenho]), 0)!.batida.golpes.filter((g) => g.peca === 'chimbal').length;
  // Semicolcheias: a caixa cobre o dela e o seguinte.
  expect(chimbal('XhhhC.hhXhhhC.hh')).toBe(16);
  expect(chimbal('XhChXhCh')).toBe(8);
  expect(chimbal('BhChBhCh')).toBe(4);
  expect(chimbal('Xh.hXhCh')).toBe(6);
});

it('na parte em que a bateria quase não aparece, o que sobrou de outro instrumento não vira levada', () => {
  const o = ouvida(['XhYhXhYh', 'XhYhXhYh']);
  const com = (bateria: number) => levadasOuvidas({ ...o, partes: o.partes.map((p) => ({ ...p, tocam: { bateria } })) }).length;
  expect([com(0.1), com(0.8)]).toEqual([0, 1]);
});
