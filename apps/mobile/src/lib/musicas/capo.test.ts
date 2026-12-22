import { expect, it } from 'vitest';
import { chaveDoCapo, lembrarCapo, lerCapos, sugerirCapo } from './capo';

const DE_G = '[Verso]\n[G]Linha [D]de [Em]exemplo [C]aqui\n[G]Outra [D/F#]linha [Am]de [C]exemplo';

it('sugere a casa em que os acordes voltam a ser abertos', () => {
  expect(sugerirCapo(DE_G, 'G', 'Ab')).toEqual({ casa: 1, tom: 'G', semPestana: true });
  expect(sugerirCapo(DE_G, 'G', 'Bb')).toEqual({ casa: 3, tom: 'G', semPestana: true });
  // Lá na casa 1 também seria sem pestana, mas aí os acordes não seriam os da gravação.
  expect(sugerirCapo('[G]Um [D]dois', 'G', 'Bb')).toMatchObject({ casa: 3 });
  expect(sugerirCapo('[Bm]Um [G]dois [D]três [A]quatro [Bm]cinco', 'Bm', 'Bm')).toEqual({ casa: 2, tom: 'Am', semPestana: false });
});

it('não sugere quando já está fácil ou quando falta o tom', () => {
  expect(sugerirCapo(DE_G, 'G', 'G')).toBeNull();
  expect(sugerirCapo(DE_G, null, 'Bb')).toBeNull();
  expect(sugerirCapo('Só a letra, sem acorde', 'G', 'Bb')).toBeNull();
});

it('lembra a casa por versão e tom, e esquece quando volta a zero', () => {
  const chave = chaveDoCapo('01a29be5-0000-7000-8000-00000b1c2d3e', 'Bb')!;
  const capos = lembrarCapo({}, chave, 3);
  expect(lerCapos(JSON.stringify(capos))[chave]).toBe(3);
  expect(capos[chaveDoCapo('01a29be5-0000-7000-8000-00000b1c2d3e', 'C')!]).toBeUndefined();
  expect(lembrarCapo(capos, chave, 0)).toEqual({});
  // Duas músicas cadastradas na mesma hora não dividem a casa.
  expect(chaveDoCapo('01a29be5-0000-7000-8000-00000b1c2d3f', 'Bb')).not.toBe(chave);
  expect(chaveDoCapo(undefined, 'C')).toBeNull();
});

it('cabe no cofre do celular e ignora o que veio estragado', () => {
  let capos = {};
  for (let i = 0; i < 200; i++) capos = lembrarCapo(capos, chaveDoCapo(`01a29be5-0000-7000-8000-0000abc${10000 + i}`, 'C#m')!, 5);
  expect(JSON.stringify(capos).length).toBeLessThan(2048);
  expect(capos).toHaveProperty(['abc10199|C#m'], 5);
  expect(lerCapos('{"a|C":99,"b|C":"3","c|C":2}')).toEqual({ 'c|C': 2 });
  expect(lerCapos('estragado')).toEqual({});
});
