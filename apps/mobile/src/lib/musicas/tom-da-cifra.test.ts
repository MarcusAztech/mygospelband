import { expect, it } from 'vitest';
import { outroTom, tomDaCifra } from './tom-da-cifra';

it.each([
  ['G D/F# Em C G D C G', 'G'],
  ['Em C G D Em C G D Em', 'Em'],
  // Começa no quarto grau e não termina na tônica, comum em refrão de louvor.
  ['C G D Em C G D Em C G D', 'G'],
  ['F#m D A E F#m D A E A', 'A'],
  ['Am Dm E7 Am F Dm E7 Am', 'Am'],
  ['Bb F/A Gm7 Eb9 Bb F4 F Bb', 'Bb'],
  ['A9 E/G# F#m7 D7M A9 E D2 A', 'A'],
  // Dominante do quinto grau: um acorde de fora não muda o tom.
  ['D A Bm G E7 A D G A D', 'D'],
  ['Eb Bb Cm Ab Eb Bb Ab Eb', 'Eb'],
  ['Dm Bb F C Dm Bb C Dm', 'Dm'],
  ['F# C#/F D#m B F# C# B F#', 'F#'],
  // Meio tom acima só no fim: vale o tom da maior parte.
  ['G C D G Em C D G G C D G Em C D G G# C# D# G#', 'G'],
])('%s → %s', (acordes, tom) => { expect(tomDaCifra(`[Verso]\n${acordes}\nletra de exemplo`)).toBe(tom); });

it('só mostra o palpite quando ele muda alguma coisa', () => {
  expect([outroTom('', 'G'), outroTom('D', 'G'), outroTom('G', 'G'), outroTom('Em', 'G'), outroTom('Db', 'C#'), outroTom('G', null)]).toEqual(['G', 'G', null, null, null, null]);
});

it('não arrisca com poucos acordes nem quando o tom é duvidoso', () => {
  expect(tomDaCifra('[G]Só [D]dois')).toBeNull();
  expect(tomDaCifra('Só a letra')).toBeNull();
  expect(tomDaCifra('C E F# Bb Ab D')).toBeNull();
});
