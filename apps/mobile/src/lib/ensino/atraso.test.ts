import { describe, expect, it } from 'vitest';
import { ATRASO_MAXIMO, lerAtraso, medirAtraso } from './atraso';

const INTERVALO = 750;
const INICIO = 10_000;
/** Doze toques, cada um `ms` depois do clique, com o balanço de uma pessoa. */
const toques = (ms: number, balanco = [0, 12, -9, 5, -14, 8]) =>
  Array.from({ length: 12 }, (_, i) => INICIO + i * INTERVALO + ms + balanco[i % balanco.length]!);
const medir = (t: number[]) => medirAtraso(t, INICIO, INTERVALO, 12);

describe('atraso do som', () => {
  it('acha o atraso de um fone sem fio, mesmo com a mão balançando um pouco', () => {
    const r = medir(toques(220));
    expect(r.tipo).toBe('atrasa');
    expect(Math.abs(r.ms - 220)).toBeLessThanOrEqual(5);
  });

  it('acha atraso maior que meio tempo', () => {
    expect(medir(toques(450))).toMatchObject({ tipo: 'atrasa' });
    expect(Math.abs(medir(toques(450)).ms - 450)).toBeLessThanOrEqual(5);
  });

  it('não corrige a pessoa: atraso pequeno ou toque adiantado fica sem ajuste', () => {
    expect(medir(toques(30))).toEqual({ tipo: 'na-hora', ms: 0 });
    expect(medir(toques(-60))).toEqual({ tipo: 'na-hora', ms: 0 });
  });

  it('um toque perdido ou muito fora não muda a medida', () => {
    const t = toques(200);
    t[3]! += 260;
    t.splice(7, 1);
    expect(Math.abs(medir(t).ms - 200)).toBeLessThanOrEqual(8);
  });

  it('dois toques no mesmo clique contam uma vez só', () => {
    const t = Array.from({ length: 5 }, (_, i) => [INICIO + i * INTERVALO + 200, INICIO + i * INTERVALO + 210]).flat();
    expect(medir(t)).toEqual({ tipo: 'poucos', ms: 0 });
  });

  it('pede de novo quando foram poucos toques ou muito tortos', () => {
    expect(medir(toques(200).slice(0, 7))).toEqual({ tipo: 'poucos', ms: 0 });
    expect(medir([])).toEqual({ tipo: 'poucos', ms: 0 });
    expect(medir(toques(200, [-160, 90, 240, -40, 170, -110]))).toEqual({ tipo: 'torto', ms: 0 });
  });

  it('lê o que ficou no aparelho e ignora o que estragou', () => {
    expect(lerAtraso('180')).toBe(180);
    expect(lerAtraso(null)).toBe(0);
    expect(lerAtraso('abc')).toBe(0);
    expect(lerAtraso('-50')).toBe(0);
    expect(lerAtraso('9000')).toBe(ATRASO_MAXIMO);
  });
});
