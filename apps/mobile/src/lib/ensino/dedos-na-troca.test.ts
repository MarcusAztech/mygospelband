import { describe, expect, it } from 'vitest';
import { momentosDe } from './aula-no-instrumento';
import { dedosNaTroca, trocaParaOuvir } from './dedos-na-troca';

const C = [null, 3, 2, 0, 1, 0], Am = [null, 0, 2, 2, 1, 0], D = [null, null, 0, 2, 3, 2], Em = [0, 2, 2, 0, 0, 0], E = [0, 2, 2, 1, 0, 0], F = [1, 3, 3, 2, 1, 1];

describe('o que cada dedo faz na troca de acordes', () => {
  it('diz quem fica parado, com o lugar, e para onde vai o outro', () => {
    expect(dedosNaTroca(C, Am)).toEqual({
      ficam: [{ corda: 2, casa: 1 }, { corda: 4, casa: 2 }],
      frase: 'O indicador e o médio ficam parados. O anelar vai para a corda 3, casa 2.',
    });
  });
  it('quem fica é o mesmo nos dois sentidos', () => {
    expect(dedosNaTroca(Am, C)!.ficam).toEqual(dedosNaTroca(C, Am)!.ficam);
  });
  it('sem dedo parado, manda levantar e pousar juntos', () => {
    expect(dedosNaTroca(D, Em)).toEqual({ ficam: [], frase: 'Nenhum dedo fica parado: levante todos juntos e pouse todos juntos. O médio vai para a corda 5, casa 2. O anelar vai para a corda 4, casa 2. O indicador sai.' });
  });
  it('o dedo que só entra', () => {
    expect(dedosNaTroca(Em, E)).toEqual({ ficam: [{ corda: 5, casa: 2 }, { corda: 4, casa: 2 }], frase: 'O médio e o anelar ficam parados. O indicador entra na corda 3, casa 1.' });
  });
  it('na mesma corda, o dedo desliza sem levantar', () => {
    const A7M = [null, 0, 2, 1, 2, 0], deslizado = [null, 0, 3, 2, 3, 0];
    expect(dedosNaTroca(A7M, deslizado)!.frase).toBe('Nenhum dedo precisa levantar. O indicador desliza na corda 3 até a casa 2. O médio desliza na corda 4 até a casa 3. O anelar desliza na corda 2 até a casa 3.');
  });
  it('quando só um desliza, ele vem primeiro e os outros não são mandados levantar com ele', () => {
    expect(dedosNaTroca([null, 0, 2, 2, 2, 0], D)!.frase).toBe('O anelar desliza na corda 2 até a casa 3, sem levantar. O indicador vai para a corda 3, casa 2. O médio vai para a corda 1, casa 2.');
  });
  it('a pestana é dita como dedo deitado', () => {
    expect(dedosNaTroca(E, F)!.frase).toContain('O indicador deita na casa 1, da corda 6 à 1.');
  });
  it('sem dedos para dizer, não diz nada', () => {
    expect(dedosNaTroca([0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0])).toBeNull();
    expect(dedosNaTroca(C, [1, 2, 3, 4, 5, 6])).toBeNull();
  });
});

describe('ouvir a troca', () => {
  it('os dois acordes, duas vezes cada, e a cada nota se sabe qual soa', () => {
    const { quadro, qualSoa } = trocaParaOuvir(C, Am);
    const soam = momentosDe(quadro).map((m) => qualSoa(m.vez!));
    expect(soam.filter((x, i) => x !== soam[i - 1])).toEqual([0, 1, 0, 1]);
    // Cinco cordas em cada um, da grossa para a fina.
    expect(quadro.onde!.slice(0, 5)).toEqual([{ corda: 5, casa: 3 }, { corda: 4, casa: 2 }, { corda: 3, casa: 0 }, { corda: 2, casa: 1 }, { corda: 1, casa: 0 }]);
    expect(quadro.sons).toHaveLength(20);
  });
});
