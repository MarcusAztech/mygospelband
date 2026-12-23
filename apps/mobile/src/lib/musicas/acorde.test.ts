import { describe, expect, it } from 'vitest';
import { AFINACAO_VIOLAO, formaNoViolao, formasNoTeclado, formasNoViolao, lerAcorde, notasNoTeclado, AFINACAO_BAIXO, notasNoBaixo } from './acorde';

const intervalos = (a: string) => lerAcorde(a)?.intervalos.join(',');
const forma = (a: string) => formaNoViolao(lerAcorde(a)!)?.map((c) => c ?? 'x').join('');

it('lê o acorde como se escreve no Brasil', () => {
  expect([intervalos('G'), intervalos('Gm'), intervalos('G7'), intervalos('G5')]).toEqual(['0,4,7', '0,3,7', '0,4,7,10', '0,7']);
  for (const maior of ['C7M', 'C7+', 'CM7', 'Cmaj7']) expect([maior, intervalos(maior)]).toEqual([maior, '0,4,7,11']);
  for (const quarta of ['D4', 'Dsus4', 'Dsus']) expect(intervalos(quarta)).toBe('0,5,7');
  expect([intervalos('Bm7(b5)'), intervalos('Bø'), intervalos('Bm7(5-)')]).toEqual(Array(3).fill('0,3,6,10'));
  expect([intervalos('Eº'), intervalos('Edim')]).toEqual(Array(2).fill('0,3,6,9'));
  expect([intervalos('C+'), intervalos('C(#5)'), intervalos('D9'), intervalos('D7(9)')]).toEqual(['0,4,8', '0,4,8', '0,2,4,7', '0,2,4,7,10']);
  expect(lerAcorde('D/F#')).toMatchObject({ raiz: 2, baixo: 6 });
  expect([lerAcorde('Refrão'), lerAcorde('G19'), lerAcorde('')]).toEqual([null, null, null]);
});

it('dá às notas o nome que elas têm no acorde', () => {
  const nomes = (a: string) => { const l = lerAcorde(a)!; return l.intervalos.map((i) => l.nomes[(l.raiz + i) % 12]).join(' '); };
  expect([nomes('E'), nomes('Bb'), nomes('Cm'), nomes('Db'), nomes('F#'), nomes('E7(#9)')]).toEqual(['Mi Sol# Si', 'Si♭ Ré Fá', 'Dó Mi♭ Sol', 'Ré♭ Fá Lá♭', 'Fá# Lá# Dó#', 'Mi  Sol# Si Ré']);
  // Fá dobrado sustenido (a nona de Mi7(#9)) fica sem nome próprio e a tela usa o comum.
  expect(lerAcorde('D/F#')!.nomes[6]).toBe('Fá#');
});

it('mostra as posições que todo mundo aprende', () => {
  const certas = { C: 'x32010', G: '320003', D: 'xx0232', Am: 'x02210', Em: '022000', Bm: 'x24432', 'F#m': '244222', Bb: 'x13331', B7: 'x21202', D9: 'xx0230', 'D/F#': '200232', 'G/B': 'x20003', 'C/E': '032010' };
  expect(Object.fromEntries(Object.keys(certas).map((a) => [a, forma(a)]))).toEqual(certas);
});

it('em todos os tons, a posição só tem notas do acorde, começa no baixo e a mão alcança', () => {
  const tipos = ['', 'm', '7', 'm7', '7M', '4', '7(4)', 'sus2', '9', '5', 'm7(b5)', 'º', '6', 'm6', '7(9)', 'm7(9)', '7M(9)', '7(b9)', '7(#9)', '7(13)', 'm7(11)', '+'];
  for (const raiz of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
    for (const nome of [...tipos.map((t) => raiz + t), ...['E', 'F#', 'G', 'B'].map((b) => `${raiz}/${b}`)]) {
      const a = lerAcorde(nome)!;
      const f = formaNoViolao(a);
      expect(f, nome).not.toBeNull();
      const soam = f!.flatMap((c, i) => (c === null ? [] : [(AFINACAO_VIOLAO[i]! + c) % 12]));
      const notas = a.intervalos.map((i) => (a.raiz + i) % 12);
      expect(soam[0], nome).toBe(a.baixo);
      expect(soam.filter((n) => !notas.includes(n) && n !== a.baixo), nome).toEqual([]);
      expect(a.intervalos.filter((i) => !a.dispensaveis.includes(i) && !soam.includes((a.raiz + i) % 12)), nome).toEqual([]);
      const presas = f!.filter((c): c is number => !!c);
      expect(Math.max(...presas) - Math.min(...presas), nome).toBeLessThanOrEqual(3);
    }
  }
});

it('no teclado, o baixo trocado fica embaixo', () => {
  expect(notasNoTeclado(lerAcorde('C')!)).toEqual([60, 64, 67]);
  expect(notasNoTeclado(lerAcorde('D/F#')!)).toEqual([54, 62, 69]);
  expect(notasNoTeclado(lerAcorde('C/D')!)).toEqual([50, 60, 64, 67]);
});

describe('contrabaixo', () => {
  const casas = (acorde: string) => notasNoBaixo(lerAcorde(acorde)!).map((p) => `${p.corda}:${p.casa}`);

  it('mostra as notas do acorde nas quatro primeiras casas, da corda grossa para a fina', () => {
    // Sol, Si, Ré, Sol, Si: um dedo por casa, sem sair do lugar.
    expect(casas('G')).toEqual(['4:3', '3:2', '2:0', '1:0', '1:4']);
  });

  it('inclui a nota depois da barra, mesmo quando ela não é do acorde', () => {
    expect(casas('C/D')).toEqual(expect.arrayContaining(['2:0']));
  });

  it('em todo acorde a nota do baixo aparece, e só entram notas dele', () => {
    for (const raiz of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const tipo of ['', 'm', '7', 'm7(b5)', 'sus4', '/G']) {
      const lido = lerAcorde(raiz + tipo)!;
      const classes = notasNoBaixo(lido).map((p) => (AFINACAO_BAIXO[4 - p.corda]! + p.casa) % 12);
      expect([raiz + tipo, new Set(classes)]).toEqual([raiz + tipo, new Set([...lido.intervalos.map((i) => (lido.raiz + i) % 12), lido.baixo])]);
    }
  });
});

describe('outras formas no violão', () => {
  const formas = (a: string) => formasNoViolao(lerAcorde(a)!).map((f) => f.map((c) => c ?? 'x').join(' '));

  it('começa pela de sempre e sobe o braço', () => {
    expect(formas('C')).toEqual(['x 3 2 0 1 0', 'x 3 5 5 5 3', '8 10 10 9 8 8', 'x x 10 12 13 12']);
    expect(formas('F')).toEqual(['x x 3 2 1 1', '1 3 3 2 1 1', 'x x 3 5 6 5', 'x 8 10 10 10 8']);
    expect(formas('Em')).toEqual(['0 2 2 0 0 0', 'x x 2 4 5 3', 'x 7 9 9 8 7']);
  });

  it('com o baixo trocado, só a forma de sempre', () => {
    expect(formas('D/F#')).toEqual(['2 0 0 2 3 2']);
  });

  it('em todos os tons, nenhuma se repete, todas têm só notas do acorde, começam na raiz e cabem na mão', () => {
    for (const raiz of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const tipo of ['', 'm', '7', 'm7', '7M', '4', '7(4)', 'sus2', '9', '5', 'm7(b5)', 'º', '6', 'm6', '7(9)', 'm7(9)', '7M(9)', '7(b9)', '7(#9)', '7(13)', 'm7(11)', '+']) {
      const a = lerAcorde(raiz + tipo)!;
      const todas = formasNoViolao(a);
      expect(todas[0]).toEqual(formaNoViolao(a));
      expect(new Set(todas.map(String)).size, raiz + tipo).toBe(todas.length);
      for (const f of todas) {
        const soam = f.flatMap((c, i) => (c === null ? [] : [(AFINACAO_VIOLAO[i]! + c - a.raiz) % 12]));
        const presas = f.filter((c): c is number => !!c);
        expect([raiz + tipo, soam[0], soam.filter((i) => !a.intervalos.includes((i + 12) % 12))]).toEqual([raiz + tipo, 0, []]);
        expect(a.intervalos.filter((i) => !a.dispensaveis.includes(i) && !soam.includes(i)), raiz + tipo).toEqual([]);
        expect(Math.max(...presas) - Math.min(...presas), raiz + tipo).toBeLessThanOrEqual(3);
        expect(Math.max(...presas), raiz + tipo).toBeLessThanOrEqual(14);
      }
    }
  });
});

describe('inversões no teclado', () => {
  const formas = (a: string) => formasNoTeclado(lerAcorde(a)!);

  it('começa pela de sempre, e cada uma tira a nota de baixo e põe em cima', () => {
    expect(formas('C')).toEqual([[60, 64, 67], [64, 67, 72], [67, 72, 76]]);
    expect(formas('Am7')).toHaveLength(4);
  });

  it('desce uma oitava quando ficaria longe do meio do teclado', () => {
    expect(formas('B')).toEqual([[71, 75, 78], [63, 66, 71], [66, 71, 75]]);
  });

  it('com o baixo trocado, ou com mais notas do que cabe na mão, só a de sempre', () => {
    for (const a of ['D/F#', 'C7(9)']) expect([a, formas(a)]).toEqual([a, [notasNoTeclado(lerAcorde(a)!)]]);
  });

  it('em todos os tons são as mesmas notas, cabem em uma oitava e nenhuma se repete', () => {
    for (const raiz of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const tipo of ['', 'm', '7', 'm7', '7M', '4', '5', 'm7(b5)', 'º', '6', '9', '+']) {
      const lido = lerAcorde(raiz + tipo)!;
      const classes = new Set(lido.intervalos.map((i) => (lido.raiz + i) % 12));
      const todas = formasNoTeclado(lido);
      expect(new Set(todas.map(String)).size, raiz + tipo).toBe(lido.intervalos.length);
      for (const f of todas) {
        expect([raiz + tipo, new Set(f.map((n) => n % 12)), f]).toEqual([raiz + tipo, classes, [...f].sort((a, b) => a - b)]);
        expect(f.at(-1)! - f[0]!, raiz + tipo).toBeLessThan(12);
      }
    }
  });
});
