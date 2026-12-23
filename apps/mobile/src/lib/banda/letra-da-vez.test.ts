import { comecarAndamento, pedacoDaVez, pedacosDaParte, partesDoAndamento, type ItemRepertorio, type ParteMapa } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';

const p = (parte: string | null, texto = 'a') => ({ parte, texto });
const mapa: ParteMapa[] = [
  { parte: 'Introdução', vezes: 1, compassos: 2 }, { parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 2, compassos: 4 },
  { parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 1, compassos: 4 },
];
const partes = partesDoAndamento(mapa);

describe('pedaços da letra de cada parte', () => {
  it('casa os nomes em inglês do Holyrics e o segundo verso', () => {
    const slides = [p(null, 'Título'), p('Verse 1'), p('Verse 1', 'b'), p('Chorus'), p('Verse 2'), p('Chorus')];
    expect([1, 2, 3, 4, 5].map((i) => pedacosDaParte(slides, partes, i))).toEqual([[1, 2], [3], [3], [4], [5]]);
    expect(pedacosDaParte(slides, partes, 0)).toEqual([]);
  });
  it('refrão escrito duas vezes seguidas são duas passadas', () => {
    const slides = [p('Verso'), p('Refrão', 'um'), p('Refrão', 'dois'), p('Refrão', 'Um'), p(null, 'dois')];
    expect(pedacosDaParte(slides, partes, 2)).toEqual([1, 2]);
    expect(pedacosDaParte(slides, partes, 3)).toEqual([3, 4]);
  });
  it('sem nome nenhum, não aponta nada', () => { expect(pedacosDaParte([p(null), p(null)], partes, 1)).toEqual([]); });
});

describe('letra da vez', () => {
  const item = (m: ParteMapa[]) => ({ ordem: 1, titulo: 'X', versao: { bpm: 120, compasso: '4/4', mapa: m } }) as unknown as ItemRepertorio;
  const a = comecarAndamento(item(mapa), 0, 0)!;
  // 120 BPM em 4/4: o compasso dura 2 s e a letra vem um tempo (0,5 s) antes.
  const em = (pedacos: ReturnType<typeof p>[], s: number) => pedacoDaVez(pedacos, a, a.inicio + s * 1000)?.pedaco;

  it('troca um tempo antes e divide a parte pelas linhas, no começo do compasso', () => {
    const letra = [p('Verso', '1\n2\n3\n4'), p('Verso', '5\n6'), p('Verso', '7\n8'), p('Refrão', 'r')];
    expect(em(letra, 0)).toBeNull();
    expect(em(letra, 3.4)).toBeNull();
    expect(em(letra, 3.5)).toBe(0);
    expect(em(letra, 11.4)).toBe(0);
    expect(em(letra, 11.5)).toBe(1);
    expect(em(letra, 15.5)).toBe(2);
    expect(em(letra, 19.5)).toBe(3);
    expect(em(letra, 59.6)).toBeUndefined();
  });
  it('com mais telas do que compassos, nenhuma fica de fora', () => {
    const letra = Array.from({ length: 10 }, (_, i) => p('Verso', `linha ${i}`));
    const vistas = new Set(Array.from({ length: 160 }, (_, i) => em(letra, 3.5 + i / 10)));
    expect([...vistas].filter((x) => x !== null).length).toBe(10);
  });
  it('parte sem tamanho fica no primeiro pedaço', () => {
    const b = comecarAndamento(item([{ parte: 'Verso', vezes: 1 }]), 0, 0)!;
    expect(pedacoDaVez([p('Verso'), p('Verso', 'b')], b, b.inicio + 60_000)).toEqual({ parte: 0, pedaco: 0 });
  });
});
