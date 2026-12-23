import { describe, expect, it } from 'vitest';
import { paraTocar } from './aula-no-instrumento';
import { acordesDaFrase, comOsAcordes } from './acordes-do-solo';
import { soloNoInstrumento } from './solo-no-instrumento';

const ACORDES = [{ nome: 'G', em: 8 }, { nome: 'D', em: 10.5 }, { nome: 'Em', em: 12 }, { nome: 'C', em: 20 }];
const frase = (onde: 'violao' | 'teclado' = 'violao') => soloNoInstrumento([64, 67, 69, 71].map((nota, i) => ({ nota, em: 10 + i * 0.5, dura: 0.45 })), onde)!.frases[0]!;

describe('os acordes por baixo da frase', () => {
  it('o que já soava no começo e os que entram no meio', () => {
    expect(acordesDaFrase(ACORDES, frase())).toEqual([{ nome: 'G', em: 0 }, { nome: 'D', em: 0.5 }]);
  });
  it('antes do primeiro acorde não há nada, e a ordem de chegada não importa', () => {
    expect(acordesDaFrase([{ nome: 'C', em: 20 }], frase())).toEqual([]);
    expect(acordesDaFrase([...ACORDES].reverse(), frase())).toHaveLength(2);
  });
  it('o mesmo acorde escrito de novo não conta duas vezes', () => {
    expect(acordesDaFrase([{ nome: 'G', em: 8 }, { nome: 'G', em: 11 }], frase()).map((a) => a.nome)).toEqual(['G']);
  });
  it.each(['violao', 'teclado'] as const)('soam junto, sem mudar o que acende: %s', (onde) => {
    const f = frase(onde);
    const antes = paraTocar(f.quadro, false), com = paraTocar(comOsAcordes(f, ACORDES), false);
    expect(com.momentos).toEqual(antes.momentos);
    const novos = com.sons.slice(antes.sons.length);
    expect([...new Set(novos.map((s) => s.em))]).toEqual([0, 0.5]);
    // Mais baixo que o solo, e o último dura até o fim da frase.
    for (const s of novos) expect(s.volume!).toBeLessThan(0.3);
    expect(Math.max(...novos.map((s) => s.em + ('dura' in s ? s.dura : 0)))).toBeCloseTo(1.95);
  });
  it('devagar e em volta, os acordes vão junto', () => {
    const f = comOsAcordes(frase(), ACORDES);
    const uma = paraTocar(f, false).sons.length;
    expect(paraTocar(f, true, 2).sons).toHaveLength(uma * 2);
    expect(paraTocar(f, true).sons.at(-1)!.em).toBeCloseTo(1);
  });
  it('acorde que o app não sabe ler fica em silêncio', () => {
    expect(comOsAcordes(frase(), [{ nome: '???', em: 0 }]).fundo).toEqual([]);
  });
});

it('a nota segurada por muito tempo não adianta a seguinte', () => {
  const f = soloNoInstrumento([{ nota: 64, em: 0, dura: 5 }, { nota: 67, em: 5, dura: 1 }], 'violao')!.frases[0]!;
  expect(f.quadro.sons.map((s) => s.em)).toEqual([0, 5]);
});
