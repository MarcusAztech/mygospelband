import { describe, expect, it } from 'vitest';
import { paraFalar } from './para-falar';

describe('texto para a voz ler', () => {
  it('acordes viram o nome que se diz', () => {
    expect(paraFalar('Os acordes principais são A, E, F#m e D.')).toBe('Os acordes principais são Lá, Mi, Fá sustenido menor e Ré.');
    expect(paraFalar('G vira Cadd9, Em7 e Dsus4 quase sem esforço.')).toBe('Sol vira Dó com nona, Mi menor com sétima e Ré com quarta quase sem esforço.');
    expect(paraFalar('Na cifra, C/E é o acorde de Dó. Em D/F#, o baixo é Fá#.')).toBe('Na cifra, Dó com baixo em Mi é o acorde de Dó. Em Ré com baixo em Fá sustenido, o baixo é Fá sustenido.');
    expect(paraFalar('Na cifra ele leva um 5: E5, A5.')).toBe('Na cifra ele leva um 5: Mi com quinta, Lá com quinta.');
    expect(paraFalar('No sus4, a nota sobe. O Mi maior (E) tem Sol#; toque o E7.')).toBe('No acorde com quarta, a nota sobe. O Mi maior tem Sol sustenido; toque o Mi com sétima.');
  });

  it('palavra que parece acorde continua palavra', () => {
    expect(paraFalar('A mão desce. E volta. Em casa, repita.')).toBe('A mão desce. E volta. Em casa, repita.');
    expect(paraFalar('Em, C, G e D é a sequência.')).toBe('Mi menor, Dó, Sol e Ré é a sequência.');
    expect(paraFalar('Se aparecer E em vez de Em, é ele chamando o Am.')).toBe('Se aparecer Mi em vez de Mi menor, é ele chamando o Lá menor.');
    expect(paraFalar('Conte: dois i e A. A mão já está pronta. O "A" já é o acorde.')).toBe('Conte: dois i e a. A mão já está pronta. O "a" já é o acorde.');
  });

  it('não repete o nome quando o texto está ensinando a letra', () => {
    expect(paraFalar('A letra é a sua nota: C é Dó, Am é Lá, F é Fá.')).toBe('A letra é a sua nota: C é Dó, A menor é Lá, F é Fá.');
    expect(paraFalar('O acorde de Dó maior (C na cifra) é Dó, Mi e Sol.')).toBe('O acorde de Dó maior (C na cifra) é Dó, Mi e Sol.');
    expect(paraFalar('Outros acordes: Sol (G) é Sol, Si e Ré.')).toBe('Outros acordes: Sol é Sol, Si e Ré.');
    expect(paraFalar('D7 é Ré, Fá#, Lá, Dó.')).toBe('Ré com sétima é Ré, Fá sustenido, Lá, Dó.');
    expect(paraFalar('Use as teclas F, J e K do computador.')).toBe('Use as teclas F, J e K do computador.');
  });

  it('compasso, contagem e graus', () => {
    expect(paraFalar('Em 6/8 conte: UM, dois, três, QUATRO.')).toBe('Em 6 por 8 conte: um, dois, três, quatro.');
    expect(paraFalar('É a progressão I–V–vi–IV. Dedos 1-2-3.')).toBe('É a progressão um, cinco, seis, quatro. Dedos 1, 2, 3.');
  });
});
