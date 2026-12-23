import { describe, expect, it } from 'vitest';
import { AFINACOES, armaduraDoTom, type CompassoEscrito, escreverNota, escreverPartitura, notaDaPeca, numerosDaTablatura, type Partitura, partituraEmAbc, partituraEmMusicXml, type PedidoDePartitura } from '../src/index.js';
import { lugaresNoBraco } from '../src/braco.js';

// 120 BPM: cada tempo dura meio segundo.
const compassos = (quantos: number, acordes: string[] = []) => Array.from({ length: quantos }, (_, i) => ({ em: 1 + i * 2, ate: 3 + i * 2, acordes: acordes[i] ? [{ nome: acordes[i]!, tempo: 0 }] : [] }));
/** `em` e `dura` em tempos, com o erro de quem toca de verdade. */
const notas = (l: [nota: number, em: number, dura: number][], erro = 0.012) => l.map(([nota, em, dura], i) => ({ nota, em: 1 + em / 2 + (i % 2 ? erro : -erro), dura: dura / 2 - 0.02 }));
const pedir = (p: Partial<PedidoDePartitura> & Pick<PedidoDePartitura, 'notas'>) => escreverPartitura({ compassos: compassos(2), tom: 'C', tempos: 4, bpm: 120, jeito: 'linha', ...p })!;
const figuras = (c: CompassoEscrito, pauta = 0) => c.pautas[pauta]!.map((f) => [f.em, f.dura, ...f.notas.map((n) => n.midi)]);
const fecha = (p: Partitura) => p.compassos.every((c) => c.pautas.every((l) => l.reduce((s, f) => (s === f.em ? s + f.dura : NaN), 0) === c.tempos * 12));

describe('escrever a partitura', () => {
  it('leva cada nota para o tempo dela e segura até a seguinte', () => {
    const p = pedir({ notas: notas([[60, 0, 1], [62, 1, 0.5], [64, 1.5, 0.5], [65, 2, 2], [67, 4, 4]]) });
    expect(figuras(p.compassos[0]!)).toEqual([[0, 12, 60], [12, 6, 62], [18, 6, 64], [24, 24, 65]]);
    expect(figuras(p.compassos[1]!)).toEqual([[0, 48, 67]]);
    expect(fecha(p)).toBe(true);
  });
  it('liga a nota que passa de um compasso para o outro', () => {
    const p = pedir({ notas: notas([[60, 0, 3], [62, 3, 2], [64, 5, 3]]) });
    expect(p.compassos[0]!.pautas[0]!.at(-1)!.notas[0]!.liga).toBe(true);
    expect(figuras(p.compassos[1]!)[0]).toEqual([0, 12, 62]);
    expect(partituraEmAbc(p, { porLinha: 4 })).toContain('D4- | D4');
  });
  it('escreve pausa onde há silêncio de verdade', () => {
    const p = pedir({ notas: notas([[60, 0, 1], [62, 2, 2], [64, 4, 4]]) });
    expect(figuras(p.compassos[0]!)).toEqual([[0, 12, 60], [12, 12], [24, 24, 62]]);
  });
  it('escreve tercinas quando a música tem, e não por um tropeço', () => {
    const tercinas = [0, 1, 2, 3].flatMap((t): [number, number, number][] => [[60, t, 1 / 3], [62, t + 1 / 3, 1 / 3], [64, t + 2 / 3, 1 / 3]]);
    const p = pedir({ notas: notas([...tercinas, [65, 4, 4]], 0.006) });
    expect(p.compassos[0]!.pautas[0]!.map((f) => f.dura)).toEqual(Array(12).fill(4));
    expect(partituraEmAbc(p, { porLinha: 4 }).match(/\(3:2:3/g)).toHaveLength(4);
    const so = pedir({ notas: notas([[60, 0, 1 / 3], [62, 1 / 3, 1 / 3], [64, 2 / 3, 1 / 3], [65, 1, 1], [67, 2, 2], [60, 4, 4]], 0.006) });
    expect(so.compassos[0]!.pautas[0]!.some((f) => f.tercina)).toBe(false);
  });
  it('dá à voz que chega atrasada a colcheia certa', () => {
    const cantada = notas([[60, 0, 1], [62, 1.16, 0.5], [64, 1.66, 0.4], [65, 2.15, 1.8], [67, 4, 4]], 0);
    expect(figuras(pedir({ notas: cantada, solta: true }).compassos[0]!).map(([em]) => em)).toEqual([0, 12, 18, 24]);
  });
  it('separa as duas mãos do piano', () => {
    const p = pedir({ jeito: 'duas-maos', notas: notas([[36, 0, 2], [60, 0, 1], [64, 0, 1], [67, 0, 1], [72, 1, 1], [43, 2, 2], [71, 2, 2], [36, 4, 4], [72, 4, 4]], 0.004) });
    expect(p.claves).toEqual(['sol', 'fa']);
    expect(figuras(p.compassos[0]!, 1)).toEqual([[0, 24, 36], [24, 24, 43]]);
    expect(figuras(p.compassos[0]!)[0]).toEqual([0, 12, 60, 64, 67]);
    expect(fecha(p)).toBe(true);
  });
  it('aceita compasso incompleto no começo e nota antes do primeiro', () => {
    const p = pedir({ compassos: [{ em: 0, ate: 1, acordes: [] }, ...compassos(2)], notas: notas([[60, -1, 1], [62, 0, 4], [64, 4, 4]]) });
    expect(p.compassos.map((c) => c.tempos)).toEqual([2, 4, 4]);
    expect(figuras(p.compassos[0]!)).toEqual([[0, 12], [12, 12, 60]]);
  });
  it('escreve a bateria sem altura nem ligadura', () => {
    const p = pedir({ jeito: 'bateria', notas: notas([[36, 0, 0.1], [42, 0, 0.1], [42, 0.5, 0.1], [38, 1, 0.1], [36, 5, 0.1]], 0.002) });
    expect(p.compassos.every((c) => c.pautas[0]!.every((f) => f.notas.every((n) => !n.liga)))).toBe(true);
    expect(partituraEmAbc(p, { porLinha: 4 })).toContain('[F!style=x!g]2!style=x!g2 c4');
    expect(partituraEmMusicXml(p, { titulo: 't', instrumento: 'Bateria' })).toContain('<display-step>F</display-step>');
  });
  it('põe cada tambor na linha dele', () => {
    const tambores = (['agudo', 'medio', 'surdo'] as const).map((tom, i): [number, number, number] => [notaDaPeca({ peca: 'caixa', tom }), i, 0.1]);
    expect(partituraEmAbc(pedir({ jeito: 'bateria', notas: notas(tambores, 0.002) }), { porLinha: 4 })).toContain('e4 d4 A4');
  });
  it('é nula sem notas ou sem compassos', () => {
    expect(escreverPartitura({ compassos: compassos(1), notas: [], tom: 'C', tempos: 4, bpm: 120, jeito: 'linha' })).toBeNull();
    expect(escreverPartitura({ compassos: [], notas: notas([[60, 0, 1]]), tom: 'C', tempos: 4, bpm: 120, jeito: 'linha' })).toBeNull();
  });
});

describe('o nome da nota no tom', () => {
  it('põe a armadura', () => {
    expect(['C', 'G', 'F', 'Em', 'Bbm', 'F#', 'Db', null].map(armaduraDoTom)).toEqual([0, 1, -1, 1, -5, 6, -5, 0]);
  });
  it('escreve sem sinal as notas da escala, e as outras como se espera', () => {
    const nome = (midi: number, armadura: number) => { const n = escreverNota(midi, armadura); return `${'CDEFGAB'[n.letra]}${n.altera > 0 ? '#' : n.altera < 0 ? 'b' : ''}${n.oitava}`; };
    expect([60, 62, 64, 65, 67, 69, 71].map((n) => nome(n, 0))).toEqual(['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4']);
    expect([nome(66, 0), nome(70, 0), nome(70, -2), nome(66, 2), nome(63, -3)]).toEqual(['F#4', 'Bb4', 'Bb4', 'F#4', 'Eb4']);
    expect(nome(71, -7)).toBe('Cb5');
  });
  it('não repete o sinal no mesmo compasso, e desfaz quando muda', () => {
    const p = pedir({ tom: 'G', notas: notas([[65, 0, 1], [65, 1, 1], [66, 2, 2], [66, 4, 4]]) });
    expect(partituraEmAbc(p, { porLinha: 4 })).toContain('=F4 F4 ^F8 | F16 |]');
  });
});

describe('a tablatura', () => {
  it('faz o acorde aberto na ponta do braço', () => {
    const [sol] = lugaresNoBraco([{ em: 0, notas: [43, 47, 50, 55, 59, 67] }], AFINACOES.violao);
    expect([43, 47, 50, 55, 59, 67].map((n) => sol!.get(n)!.casa)).toEqual([3, 2, 0, 0, 0, 3]);
  });
  it('põe cada nota do acorde numa corda, na altura certa', () => {
    const toques = [[57, 60, 64], [64, 69, 72, 76], [55, 59, 62, 67]].map((n, em) => ({ em, notas: n }));
    lugaresNoBraco(toques, AFINACOES.violao).forEach((lugares, i) => {
      expect(new Set([...lugares!.values()].map((l) => l.corda)).size).toBe(toques[i]!.notas.length);
      for (const [nota, { corda, casa }] of lugares!) expect(AFINACOES.violao[6 - corda]! + casa).toBe(nota);
      const presas = [...lugares!.values()].map((l) => l.casa).filter(Boolean);
      expect(Math.max(...presas) - Math.min(...presas)).toBeLessThanOrEqual(4);
    });
  });
  it('não pula pelo braço numa frase', () => {
    const casas = lugaresNoBraco([69, 72, 74, 76, 74, 72, 69].map((n, em) => ({ em: em / 2, notas: [n] })), AFINACOES.violao).map((l) => [...l!.values()][0]!.casa);
    expect(Math.max(...casas) - Math.min(...casas)).toBeLessThanOrEqual(4);
  });
  it('tira do violão a nota que a mão não alcança e dá um número para cada nota tocada', () => {
    const p = pedir({ jeito: 'acordes', afinacao: AFINACOES.violao, notas: notas([[43, 0, 2], [59, 0, 2], [95, 0, 2], [45, 2, 4], [64, 6, 2]], 0.002) });
    expect(p.compassos[0]!.pautas[0]![0]!.notas.map((n) => n.midi)).toEqual([43, 59]);
    // O Lá passa de um compasso para o outro e só é tocado uma vez.
    expect(numerosDaTablatura(p).map((l) => l!.casa)).toHaveLength(4);
    expect(partituraEmMusicXml(p, { titulo: 't', instrumento: 'Violão' })).toContain('<technical><string>6</string><fret>3</fret></technical>');
  });
});

describe('o arquivo para o MuseScore', () => {
  it('fecha os compassos, com armadura, acordes e texto seguro', () => {
    const p = pedir({ tom: 'D', compassos: compassos(2, ['D', 'A/C#']), partes: [{ nome: 'Verso', em: 1 }], notas: notas([[62, 0, 2], [66, 2, 2], [69, 4, 4]]) });
    const xml = partituraEmMusicXml(p, { titulo: 'Graça & <paz>', instrumento: 'Voz' });
    expect(xml).toContain('<work-title>Graça &amp; &lt;paz&gt;</work-title>');
    expect(xml).toContain('<fifths>2</fifths>');
    for (const t of ['Verso', 'D', 'A/C#']) expect(xml).toContain(`>${t}</words>`);
    // Quarenta e oito doze avos em cada compasso de quatro.
    for (const m of xml.split('<measure').slice(1)) expect([...m.matchAll(/<duration>(\d+)/g)].reduce((s, [, d]) => s + Number(d), 0)).toBe(48);
  });
});
