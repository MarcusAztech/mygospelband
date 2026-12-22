import { describe, expect, it } from 'vitest';
import { conferirTroca, notaDaTroca, notaDasTrocas, recadoDaTroca } from './inversoes';

const C = [60, 64, 67], F = [60, 65, 69];

describe('acordes perto da mão', () => {
  it('a posição mais perto acerta, em qualquer ordem de toque', () => {
    expect(conferirTroca(C, F, [69, 60, 65])).toEqual({ resultado: 'perto', andou: 3, minimo: 3 });
  });
  it('outra posição que anda o mesmo tanto também acerta', () => {
    // De Dó para Si bemol, descer ou subir dá na mesma: 6 teclas.
    expect(conferirTroca(C, [58, 62, 65], [62, 65, 70])).toEqual({ resultado: 'perto', andou: 6, minimo: 6 });
  });
  it('o acorde certo longe da mão diz quanto andou e quanto bastava', () => {
    const r = conferirTroca(C, F, [65, 69, 72]);
    expect(r).toEqual({ resultado: 'longe', andou: 15, minimo: 3 });
    expect(recadoDaTroca('F', r)).toBe('É F, mas longe. Somando os três dedos, a mão andou 15 teclas. Dá para andar só 3.');
  });
  it('nota de fora do acorde não passa', () => {
    const r = conferirTroca(C, F, [60, 64, 69]);
    expect(r.resultado).toBe('outro');
    expect(recadoDaTroca('F', r)).toBe('Essas três notas não formam F. Tente de novo.');
  });
  it('a mesma nota em duas oitavas não vale por duas do acorde', () => {
    expect(conferirTroca(C, F, [60, 65, 72]).resultado).toBe('outro');
  });
  it('de primeira vale 100, cada erro tira 30 e pedir para ver zera', () => {
    expect([notaDaTroca(0, false), notaDaTroca(1, false), notaDaTroca(2, false), notaDaTroca(9, false), notaDaTroca(0, true)]).toEqual([100, 70, 40, 10, 0]);
    expect(notaDasTrocas([100, 70, 0])).toBe(57);
  });
});
