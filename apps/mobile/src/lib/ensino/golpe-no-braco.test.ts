import { describe, expect, it } from 'vitest';
import { golpeNoBraco } from './golpe-no-braco';
import { formasDoViolao, toquesDoViolao } from './violao-nos-acordes';

const [c] = formasDoViolao(['C']);
const forma = c!.forma!, notas = c!.notas;
const golpe = (jeito: Parameters<typeof toquesDoViolao>[1], passo: number, quais = notas) => golpeNoBraco(forma, quais, toquesDoViolao(quais, jeito, '4/4'), '4/4', passo);

describe('o golpe da vez no braço', () => {
  it('no dedilhado, a corda que soa', () => {
    expect(golpe('dedilhado', 0)).toEqual({ qual: 0, soando: { corda: 5, casa: 3 } });
    // P I M I A: o quinto golpe é o anelar na corda mais fina.
    const passos = Array.from({ length: 16 }, (_, p) => golpe('dedilhado', p)!);
    expect(passos.find((g) => g.qual === 4)!.soando).toEqual({ corda: 1, casa: 0 });
  });
  it('com capotraste o som sobe, mas o lugar na mão é o mesmo', () => {
    expect(golpe('dedilhado', 0, notas.map((n) => n + 2))!.soando).toEqual({ corda: 5, casa: 3 });
  });
  it('na batida soam todas: nenhuma se destaca, e cada golpe conta', () => {
    expect(golpe('aberta', 0)).toEqual({ qual: 0, soando: null });
    expect(new Set(Array.from({ length: 16 }, (_, p) => golpe('aberta', p)!.qual)).size).toBe(4);
  });
  it('antes do primeiro golpe não há nada', () => {
    expect(golpeNoBraco(forma, notas, [{ tempo: 2, notas }], '4/4', 0)).toBeNull();
  });
});
