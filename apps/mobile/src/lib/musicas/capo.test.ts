import { expect, it } from 'vitest';
import { sugerirCapo } from './capo';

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
