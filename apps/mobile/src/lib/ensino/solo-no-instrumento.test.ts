import { describe, expect, it } from 'vitest';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { notaDaCorda } from './avaliacao';
import { CABEM_NA_FRASE, frasesDoSolo, minutos, type NotaDoSolo, soloNoInstrumento, pedacoDaFrase } from './solo-no-instrumento';

/** Notas seguidas, a partir de `em`, uma a cada `cada` segundos. */
const seguidas = (notas: number[], em = 0, cada = 0.25): NotaDoSolo[] => notas.map((nota, i) => ({ nota, em: em + i * cada, dura: cada * 0.9 }));
const alturas = (onde: 'violao' | 'baixo', s: ReturnType<typeof soloNoInstrumento>) => s!.frases.map((f) => f.quadro.onde!.map((l) => notaDaCorda(onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO, l.corda, l.casa)));

describe('as frases do solo', () => {
  it('uma pausa separa duas frases', () => {
    const solo = [...seguidas([64, 67, 69, 71], 10), ...seguidas([69, 67, 64], 13)];
    expect(frasesDoSolo(solo).map((f) => f.map((n) => n.nota))).toEqual([[64, 67, 69, 71], [69, 67, 64]]);
  });
  it('a frase comprida é cortada onde a mão descansa mais, sem perder nota nem deixar nota sozinha', () => {
    const solo = [...seguidas([60, 62, 64, 65, 67, 69, 71, 72]), ...seguidas([71, 69, 67, 65, 64, 62, 60, 59], 2.3)];
    const frases = frasesDoSolo(solo);
    expect(frases.map((f) => f.length)).toEqual([8, 8]);
    const corrido = frasesDoSolo(seguidas(Array.from({ length: 40 }, (_, i) => 60 + (i % 7))));
    expect(corrido.flat()).toHaveLength(40);
    for (const f of corrido) { expect(f.length).toBeLessThanOrEqual(CABEM_NA_FRASE); expect(f.length).toBeGreaterThan(2); }
  });
  it('põe em ordem e deixa de fora o que não é nota', () => {
    const solo = [{ nota: 62, em: 0.5, dura: 0.2 }, { nota: 60, em: 0, dura: 0.2 }, { nota: Number.NaN, em: 1, dura: 0.2 }, { nota: 64, em: 1, dura: 0 }];
    expect(frasesDoSolo(solo).flat().map((n) => n.nota)).toEqual([60, 62]);
    expect(frasesDoSolo([])).toEqual([]);
  });
});

describe('o solo no instrumento', () => {
  it('toca na altura e no tempo da gravação, e diz em que ponto dela está', () => {
    const s = soloNoInstrumento([...seguidas([64, 67, 69, 71], 10, 0.5), ...seguidas([69, 67], 15)], 'violao')!;
    expect(s.oitavas).toBe(0);
    expect(alturas('violao', s)).toEqual([[64, 67, 69, 71], [69, 67]]);
    expect(s.frases[0]!.quadro.sons.map((x) => x.em)).toEqual([0, 0.5, 1, 1.5]);
    expect(s.frases[0]!.de).toBe(10);
    expect(s.frases[0]!.ate).toBeCloseTo(11.95);
  });
  it('a guitarra alcança o agudo do braço em vez de descer uma oitava', () => {
    const s = soloNoInstrumento(seguidas([76, 79, 81]), 'violao')!;
    expect(alturas('violao', s)).toEqual([[76, 79, 81]]);
  });
  it('quando não cabe, o solo inteiro muda de oitava junto', () => {
    const s = soloNoInstrumento([...seguidas([64, 67, 71]), ...seguidas([43, 45, 47], 3)], 'baixo')!;
    expect(s.oitavas).toBeLessThan(0);
    expect(alturas('baixo', s).flat()).toEqual([64, 67, 71, 43, 45, 47].map((n) => n + 12 * s.oitavas));
  });
  it('no contrabaixo, começa pelas casas de baixo quando dá', () => {
    const s = soloNoInstrumento(seguidas([52, 55, 57]), 'baixo')!;
    expect(Math.max(...s.frases[0]!.quadro.onde!.map((l) => l.casa))).toBeLessThanOrEqual(12);
  });
  it('diz quais notas a escuta não garantiu, sem repetir', () => {
    const certezas = [0.9, 0.3, undefined, 0.2];
    const s = soloNoInstrumento(seguidas([64, 67, 69, 67]).map((n, i) => ({ ...n, certeza: certezas[i] })), 'violao')!;
    expect(s.frases[0]!.duvidas).toEqual([67]);
  });
  it('a mão fica perto de onde estava na frase anterior', () => {
    // A segunda frase também cabe na ponta do braço, mas a mão está lá em cima.
    const s = soloNoInstrumento([...seguidas([74, 76, 79]), ...seguidas([64, 67, 69], 3)], 'violao')!;
    const casas = s.frases.map((f) => f.quadro.onde!.map((l) => l.casa));
    expect(Math.min(...casas[1]!)).toBeGreaterThanOrEqual(5);
  });
  it('no teclado fica como soou', () => {
    const s = soloNoInstrumento(seguidas([64, 67, 69]), 'teclado')!;
    expect(s.frases[0]!.quadro.desenho).toEqual({ tipo: 'teclas', notas: [64, 67, 69] });
  });
  it('sem nota, ou larga demais para o braço, não inventa', () => {
    expect(soloNoInstrumento([], 'violao')).toBeNull();
    expect(soloNoInstrumento(seguidas([28, 96]), 'baixo')).toBeNull();
  });
});

it('o ponto da gravação em minutos', () => {
  expect([0, 9.7, 72, 605].map(minutos)).toEqual(['0:00', '0:09', '1:12', '10:05']);
});

describe('pedacoDaFrase', () => {
  it('dá um fôlego antes e depois, sem começar antes da gravação', () => {
    expect(pedacoDaFrase({ de: 10, ate: 13 })).toEqual({ de: 9.5, ate: 13.3 });
    expect(pedacoDaFrase({ de: 0.2, ate: 2 })).toEqual({ de: 0, ate: 2.3 });
  });
});
