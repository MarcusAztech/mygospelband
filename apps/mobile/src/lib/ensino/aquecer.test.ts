import type { PassoDoAquecimento } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { comentarPasso, nomesDaVolta, notaDoAquecimento, notasCertas, roteiroDoPasso, voltaParaMostrar } from './aquecer';

const passo: PassoDoAquecimento = { id: 'x', nome: 'X', como: '', silabas: ['a', 'e', 'i'], desenho: [0, 2, 4], segundosPorNota: 0.5, bases: [60, 62] };
const { sons, vezes, fim } = roteiroDoPasso(passo);
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Canta cada vez com 50 leituras por segundo. `ajuste` muda a nota (em semitons); `atraso` em segundos. */
const cantar = (ajuste = 0, atraso = 0) => vezes.flatMap((v) => v.notas.flatMap((n, i) =>
  Array.from({ length: 25 }, (_, k) => ({ t: v.de + atraso + i * v.dura + k / 50, hz: hz(n + ajuste) }))));

describe('roteiro do aquecimento', () => {
  it('toca o desenho, dá tempo de respirar e abre a vez da pessoa sem som do app junto', () => {
    expect(sons.map((s) => s.nota)).toEqual([60, 62, 64, 62, 64, 66]);
    expect(vezes.map((v) => v.notas)).toEqual([[60, 62, 64], [62, 64, 66]]);
    for (const v of vezes) {
      const ate = v.de + v.dura * v.notas.length;
      expect(sons.every((s) => s.em + s.dura <= v.de - 0.2 || s.em >= ate)).toBe(true);
      expect(ate).toBeLessThanOrEqual(fim);
    }
  });
});

describe('o que a pessoa cantou', () => {
  it('conta as notas alcançadas, mesmo com um pouco de atraso ou uma oitava abaixo', () => {
    expect(notasCertas(vezes, cantar())).toBe(6);
    expect(notasCertas(vezes, cantar(0, 0.15))).toBe(6);
    expect(notasCertas(vezes, cantar(-12))).toBe(6);
  });
  it('nota de fora e silêncio não contam', () => {
    expect(notasCertas(vezes, cantar(1))).toBe(0);
    expect(notasCertas(vezes, [])).toBe(0);
  });
  it('a nota junta só o que foi ouvido; sem nada ouvido, não há nota', () => {
    expect(notaDoAquecimento([{ certas: 6, total: 6, ouviu: true }, null, { certas: 3, total: 6, ouviu: true }])).toBe(75);
    expect(notaDoAquecimento([{ certas: 0, total: 6, ouviu: false }, null])).toBeNull();
    expect(notaDoAquecimento([])).toBeNull();
  });
  it('comenta sem cobrar demais de quem está aquecendo', () => {
    expect(comentarPasso({ certas: 0, total: 6, ouviu: false })).toMatch(/não ouvi/i);
    expect(comentarPasso({ certas: 6, total: 6, ouviu: true })).toMatch(/6 de 6/);
    expect(comentarPasso({ certas: 2, total: 6, ouviu: true })).toMatch(/2 de 6/);
  });
});

describe('a vez que vale olhar', () => {
  const daVolta = (v: number, ajuste = 0) => cantar(ajuste).filter((l) => l.t >= vezes[v]!.de && l.t < vezes[v]!.de + 1.5);
  it('é a que teve mais notas fora, com a voz de cada nota separada', () => {
    const v = voltaParaMostrar(vezes, [...daVolta(0, 1), ...daVolta(1)])!;
    expect(v).toMatchObject({ notas: [60, 62, 64], escapou: true });
    expect(v.voz.janelas.map((j) => j.indice)).toEqual([0, 1, 2]);
    expect(v.voz.leituras.map((l) => l.length)).toEqual([25, 25, 25]);
    expect(v.voz.leituras[0]![0]!.cents).toBeCloseTo(100);
  });
  it('com tudo no lugar, é a mais aguda', () => {
    expect(voltaParaMostrar(vezes, cantar())).toMatchObject({ notas: [62, 64, 66], escapou: false });
  });
  it('a vez em que a pessoa ficou quieta não tem o que mostrar', () => {
    expect(voltaParaMostrar(vezes, daVolta(1))).toMatchObject({ notas: [62, 64, 66] });
    expect(voltaParaMostrar(vezes, [])).toBeNull();
  });
});

it('os nomes seguem a escrita de quem começa: de Mi, Sol#; de Mi♭, Si♭', () => {
  expect(nomesDaVolta([52, 54, 56, 54, 52])).toEqual(['Mi', 'Fá#', 'Sol#', 'Fá#', 'Mi']);
  expect(nomesDaVolta([51, 55, 58])).toEqual(['Mi♭', 'Sol', 'Si♭']);
});
