import { beforeAll, describe, expect, it } from 'vitest';
import { emMono, gravarWav, lerWav, montar, ouvir, reabrir, rascunhoDaCifra, type Analise, type Ouvida } from '../src/index.js';
import { linhaDaVoz } from '../src/notas.js';
import { banda, HZ, modelos } from './ajuda.js';

const VERSO = ['G', 'D', 'Em', 'C'];
const REFRAO = ['C', 'G', 'D', 'Em'];
const musica = banda(100, 0.5, [
  { acordes: VERSO }, { acordes: [...VERSO, ...VERSO], canta: true, bate: true }, { acordes: [...REFRAO, ...REFRAO], canta: true, bate: true },
  { acordes: VERSO, sola: true, bate: true }, { acordes: [...REFRAO, ...REFRAO], canta: true, bate: true },
]);

describe('ouvir com os instrumentos separados', () => {
  let ouvida: Ouvida;
  let a: Analise;
  const passos: number[] = [];
  beforeAll(async () => {
    ouvida = await ouvir(musica.som, musica.separados, await modelos(), (f) => passos.push(f));
    a = montar(ouvida, { bpm: null, compasso: null });
  }, 120_000);

  it('acha tom, andamento e compasso', () => {
    expect(a.tom).toBe('G');
    expect(Math.abs(a.bpm - 100)).toBeLessThan(1);
    expect(a.tempos).toBe(4);
    expect(Math.abs(a.compassos[0]!.em - 0.5)).toBeLessThan(0.1);
  });

  it('acha o acorde de cada compasso', () => {
    const certos = [VERSO, VERSO, VERSO, REFRAO, REFRAO, VERSO, REFRAO, REFRAO].flat();
    expect(a.compassos.map((c) => c.acordes[0]?.nome)).toEqual(certos);
  });

  it('divide em partes e dá os nomes', () => {
    expect(a.partes.map((p) => [p.nome, p.compassos])).toEqual([['Introdução', 4], ['Verso', 8], ['Refrão', 8], ['Solo', 4], ['Refrão', 8]]);
    expect(a.partes[0]!.tocam!.bateria).toBe(0);
    expect(a.partes[1]!.tocam!.voz).toBeGreaterThan(0.5);
  });

  it('acha as notas do solo, na altura e na hora certas', () => {
    expect(a.solos).toHaveLength(1);
    const achadas = musica.solo.filter((s) => a.solos![0]!.notas.some((n) => n.nota === s.nota && Math.abs(n.em - s.em) < 0.08));
    expect(achadas.length / musica.solo.length).toBeGreaterThan(0.85);
  });

  it('acha a melodia cantada', () => {
    // Verso e refrão da `banda`: a voz canta as notas do acorde, uma por tempo.
    expect(a.voz!.length).toBeGreaterThan(40);
    expect(a.voz!.every((n) => a.partes.some((p) => p.tocam!.voz > 0.5 && n.em > p.em - 0.2 && n.em < p.ate + 0.2))).toBe(true);
  });

  it('ouve a bateria, na hora certa e só onde ela toca', () => {
    // A `banda` põe um grave no 1 e no 3 e um chiado no 2 e no 4, da segunda parte em diante.
    const bumbos = a.bateria!.filter((t) => t.peca === 'bumbo').map((t) => t.em);
    expect(bumbos).toHaveLength(56);
    expect(bumbos.every((em) => { const n = (em - 0.5) / 1.2; return n > 7.9 && Math.abs(n - Math.round(n)) < 0.05; })).toBe(true);
  });

  it('avisa quanto andou, sempre para a frente', () => {
    expect(passos.at(-1)).toBe(1);
    expect(passos).toEqual([...passos].sort((x, y) => x - y));
  });

  it('refaz os compassos com outro andamento sem ouvir de novo', () => {
    const dobro = montar(ouvida, { bpm: 200, compasso: 4 });
    expect(Math.abs(dobro.bpm - 200)).toBeLessThan(2);
    expect(dobro.compassos.length).toBeGreaterThan(a.compassos.length * 1.9);
    expect(dobro.acordes).toBe(a.acordes);
  });

  it('muda o primeiro tempo do compasso de lugar, e quatro empurrões voltam ao começo', () => {
    const t = 60 / 100;
    const um = montar(ouvida, { bpm: a.bpm, compasso: 4, desloca: 1 });
    expect(um.desloca).toBe(1);
    expect(um.compassos.some((c) => Math.abs(c.em - (0.5 + t)) < 0.1)).toBe(true);
    expect(um.compassos.some((c) => Math.abs(c.em - (0.5 + 4 * t)) < 0.1)).toBe(false);
    expect(montar(ouvida, { bpm: a.bpm, compasso: 4, desloca: 4 }).compassos).toEqual(montar(ouvida, { bpm: a.bpm, compasso: 4 }).compassos);
    expect(montar(ouvida, { bpm: a.bpm, compasso: 4, desloca: -1 }).desloca).toBe(3);
  });

  it('reabre o que já foi ouvido sem os modelos, e refaz a conta igual', () => {
    const deNovo = reabrir(musica.som, musica.separados, a);
    expect(montar(deNovo, { bpm: a.bpm, compasso: 4 })).toEqual(montar(ouvida, { bpm: a.bpm, compasso: 4 }));
    // As faixas podem ter dado lugar às de outra música: os solos achados ficam.
    const semFaixas = montar(reabrir(musica.som, null, a), { bpm: a.bpm, compasso: 4 });
    expect(semFaixas.solos).toEqual(a.solos);
    expect(semFaixas.voz).toEqual(a.voz);
    expect(semFaixas.bateria).toEqual(a.bateria);
    expect(semFaixas.compassos).toEqual(a.compassos);
    // Escuta só cifrada continua sem solos.
    expect(montar(reabrir(musica.som, null, { ...a, solos: null, baixo: null, voz: null }), { bpm: a.bpm, compasso: 4 }).solos).toBeNull();
  }, 60_000);

  it('escreve o rascunho no formato da cifra do app', () => {
    expect(rascunhoDaCifra(a).split('\n\n').slice(0, 2)).toEqual(['[Introdução]\n| G | D | Em | C |', '[Verso]\n| G | D | Em | C |\n| G | D | Em | C |']);
  });
});

it('sem os instrumentos separados, chama as partes de A, B, C e não inventa solo', async () => {
  const a = montar(await ouvir(musica.som, null, await modelos()), { bpm: 100, compasso: 4 });
  expect(a.partes.every((p) => /^Parte [A-Z]$/.test(p.nome) && p.tocam === null)).toBe(true);
  expect(a.solos).toBeNull();
  expect(a.bateria).toBeNull();
}, 60_000);

it('gravação sem música não quebra', async () => {
  const quieto = new Float32Array(HZ * 20);
  const a = montar(await ouvir(quieto, { voz: quieto, bateria: quieto, baixo: quieto, outros: quieto }, await modelos()), { bpm: null, compasso: null });
  expect(a.partes).toEqual([]);
  expect(a.solos).toEqual([]);
  expect(a.voz).toEqual([]);
}, 60_000);

it('repete a parte igual com "2x" e põe % no compasso sem acorde', () => {
  const c = (nome?: string) => ({ em: 0, ate: 1, acordes: nome ? [{ nome, tempo: 0 }] : [] });
  const p = (nome: string, compasso: number) => ({ nome, grupo: 0, em: 0, ate: 1, compasso, compassos: 2, tocam: null });
  expect(rascunhoDaCifra({ compassos: [c('G'), c(), c('G'), c()], partes: [p('Refrão', 0), p('Refrão', 2)] })).toBe('[Refrão 2x]\n| G | % |');
});

it('lê de volta o WAV que gravou', () => {
  const lido = lerWav(gravarWav(Float32Array.of(0, 0.5, -1), 44_100));
  expect([...lido].map((x) => Math.round(x * 100) / 100)).toEqual([0, 0.5, -1]);
});

it('grava WAV de 16 bits em um canal, sem estourar', () => {
  const v = new DataView(gravarWav(Float32Array.of(0, 1, -2), 44_100));
  expect(String.fromCharCode(...new Uint8Array(v.buffer, 0, 4))).toBe('RIFF');
  expect([v.getUint32(24, true), v.getUint32(40, true)]).toEqual([44_100, 6]);
  expect([44, 46, 48].map((i) => v.getInt16(i, true))).toEqual([0, 32767, -32767]);
  expect([...emMono([Float32Array.of(1, 0), Float32Array.of(0, 0.5)])]).toEqual([0.5, 0.25]);
});

describe('a linha da voz', () => {
  const som = (partes: [segundos: number, forca: number][]) => Float32Array.from(partes.flatMap(([s, f]) => Array.from({ length: Math.round(s * HZ) }, (_, i) => f * Math.sin(i / 10))));
  const nota = (n: number, em: number, dura: number, certeza = 0.8) => ({ nota: n, em, dura, certeza });

  it('emenda os pedaços da nota longa, com a escorregada de semitom no meio', () => {
    const linha = linhaDaVoz([nota(60, 0, 0.5), nota(60, 0.5, 0.3), nota(61, 0.8, 0.09), nota(60, 0.89, 1.1)], som([[2, 0.5]]));
    expect(linha.map((n) => n.nota)).toEqual([60]);
    expect(linha[0]!.dura).toBeCloseTo(1.99, 1);
  });

  it('separa duas sílabas na mesma nota quando a voz para entre elas', () => {
    expect(linhaDaVoz([nota(60, 0, 0.5), nota(60, 0.58, 0.5)], som([[0.5, 0.5], [0.08, 0], [0.5, 0.5]]))).toHaveLength(2);
  });

  it('não escreve o eco depois que a voz calou', () => {
    expect(linhaDaVoz([nota(60, 0, 1), nota(64, 1.2, 0.5)], som([[1, 0.5], [1, 0.02]])).map((n) => n.nota)).toEqual([60]);
  });
});
