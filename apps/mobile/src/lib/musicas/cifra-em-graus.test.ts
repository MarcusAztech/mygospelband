import { expect, it } from 'vitest';
import { acordeEmGrau } from './cifra-em-graus';

const todos = (cifra: string, tom: string | null) => cifra.split(' ').map((a) => acordeEmGrau(a, tom)).join(' ');

it('escreve os acordes do tom maior e do menor em graus', () => {
  expect(todos('G Am Bm C D Em F#°', 'G')).toBe('I ii iii IV V vi vii°');
  expect(todos('Am Bdim C Dm Em F G', 'Am')).toBe('i ii° III iv v VI VII');
});

it('guarda o que vem depois do acorde e o baixo', () => {
  expect(todos('D7/F# Em7 Cmaj7 C7M Dsus4 Am7(9) Gm7(b5) G5 Bb (D)', 'G')).toBe('V7/7 vi7 IVmaj7 IV7M Vsus4 ii7(9) i7(b5) I5 bIII (V)');
  expect(todos('F#m7b5 F#ø', 'G')).toBe('vii7b5 viiø');
});

it('é o mesmo em qualquer tom, também quando a nota tem dois nomes', () => {
  expect(todos('Ab Fm Db Eb/G', 'Ab')).toBe(todos('G Em C D/F#', 'G'));
  expect(todos('C# G#', 'Db')).toBe('I V');
});

it('sem tom conhecido, ou no que não é acorde, não muda nada', () => {
  expect(todos('G D/F#', null)).toBe('G D/F#');
  expect(todos('| 2x %', 'G')).toBe('| 2x %');
});
