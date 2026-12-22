import type { NotaEscrita } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { COMECO, lerTecla, notaDaLeitura, ondeFica, suplementares, teclasDaLeitura } from './ler-notas';

const n = (passo: number, acidente: NotaEscrita['acidente'] = 0): NotaEscrita => ({ passo, acidente });
const NOTAS = [n(28), n(29), n(31, 1), n(30)]; // Dó, Ré, Fá#, Mi
const tocar = (...teclas: number[]) => teclas.reduce((e, t) => lerTecla(e, t, NOTAS), COMECO);

describe('ler notas na pauta', () => {
  it('anda na ordem e dá 100 a quem acerta de primeira', () => {
    const e = tocar(60, 62, 66, 64);
    expect(e).toMatchObject({ em: 4, errada: null, erros: 0 });
    expect(notaDaLeitura(e, NOTAS.length)).toBe(100);
  });
  it('tecla errada não anda, e a nota só conta as acertadas de primeira', () => {
    const e = tocar(60, 65);
    expect(e).toMatchObject({ em: 1, errada: 65, erros: 1, deprimeira: [true] });
    expect(notaDaLeitura(tocar(60, 65, 62, 66, 64), 4)).toBe(75);
  });
  it('a oitava conta: o Dó de cima não é o Dó central', () => {
    expect(tocar(72)).toMatchObject({ em: 0, errada: 72 });
  });
  it('depois de acabar, mais teclas não mudam nada', () => {
    const e = tocar(60, 62, 66, 64);
    expect(lerTecla(e, 61, NOTAS)).toBe(e);
  });
  it('diz o lugar na pauta, por dentro e por fora dela', () => {
    expect(ondeFica(n(32), 'sol')).toBe('na 2ª linha');
    expect(ondeFica(n(33), 'sol')).toBe('no 2º espaço');
    expect(ondeFica(n(28), 'sol')).toBe('na 1ª linha extra abaixo da pauta');
    expect(ondeFica(n(29), 'sol')).toBe('logo abaixo da pauta');
    expect(ondeFica(n(28), 'fa')).toBe('na 1ª linha extra acima da pauta');
    expect(ondeFica(n(39), 'sol')).toBe('logo acima da pauta');
    expect(ondeFica(n(26), 'sol')).toBe('na 2ª linha extra abaixo da pauta');
    expect(ondeFica(n(27), 'sol')).toBe('abaixo da 1ª linha extra abaixo da pauta');
    expect(ondeFica(n(31, 1), 'sol')).toBe('no 1º espaço, com sustenido');
    expect(ondeFica(n(34, -1), 'sol')).toBe('na 3ª linha, com bemol');
  });
  it('desenha só as linhas extras que a nota pede', () => {
    expect([-4, -3, -2, -1, 0, 8, 9, 10, 11, 12].map(suplementares)).toEqual([[-2, -4], [-2], [-2], [], [], [], [], [10], [10], [10, 12]]);
  });
  it('o tecladinho sempre mostra o Dó central, para servir de referência', () => {
    expect(teclasDaLeitura([n(33), n(34)])).toContain(60);
  });
});
