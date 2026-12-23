import { describe, expect, it } from 'vitest';
import { formasNoViolao, lerAcorde } from '../../musicas/acorde';
import { dedosDaForma, dizerPose, poseDasNotas, poseDoAcorde } from './pose';

const X = null;
/** "corda:dedo", da mais grossa para a mais fina. */
const dedilhado = (forma: (number | null)[]) => dedosDaForma(forma)?.map((d) => `${d.corda}${d.ate ? `-${d.ate}` : ''}:${d.dedo}`).sort().reverse().join(' ');

describe('dedos do acorde', () => {
  it.each([
    ['C', [X, 3, 2, 0, 1, 0], '5:3 4:2 2:1'], ['D', [X, X, 0, 2, 3, 2], '3:1 2:3 1:2'], ['E', [0, 2, 2, 1, 0, 0], '5:2 4:3 3:1'],
    ['Am', [X, 0, 2, 2, 1, 0], '4:2 3:3 2:1'], ['G', [3, 2, 0, 0, 0, 3], '6:2 5:1 1:3'], ['G com quatro dedos', [3, 2, 0, 0, 3, 3], '6:2 5:1 2:3 1:4'],
    ['F', [1, 3, 3, 2, 1, 1], '6-1:1 5:3 4:4 3:2'], ['F sem pestana inteira', [X, X, 3, 2, 1, 1], '4:3 3:2 2-1:1'],
    ['Fm', [1, 3, 3, 1, 1, 1], '6-1:1 5:3 4:4'], ['Bm', [X, 2, 4, 4, 3, 2], '5-1:1 4:3 3:4 2:2'], ['C7', [X, 3, 2, 3, 1, 0], '5:3 4:2 3:4 2:1'],
  ])('%s como se ensina', (_, forma, esperado) => { expect(dedilhado(forma)).toBe(esperado); });

  it('nenhuma pestana cala uma corda solta e nenhum dedo aperta dois lugares', () => {
    for (const raiz of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const tipo of ['', 'm', '7', 'm7', '7M', 'sus4', 'sus2', '6', 'm6', '9', 'm9', 'º', 'm7(b5)', '4', 'add9']) {
      for (const forma of formasNoViolao(lerAcorde(raiz + tipo)!)) {
        const dedos = dedosDaForma(forma);
        if (!dedos) continue;
        expect(new Set(dedos.map((d) => d.dedo)).size, `${raiz}${tipo} ${forma}`).toBe(dedos.length);
        // O que a mão faz soar tem de ser a forma pedida.
        const soa = forma.map((c, i) => {
          const corda = forma.length - i;
          return c === null ? null : Math.max(0, ...dedos.filter((d) => d.corda === corda || (d.ate && corda <= d.corda && corda >= d.ate)).map((d) => d.casa));
        });
        expect(soa, `${raiz}${tipo}`).toEqual(forma);
      }
    }
  });
});

describe('pose', () => {
  it('sem dedos bastantes, mostra só as marcas', () => {
    expect(poseDoAcorde([1, 0, 2, 3, 4, 5])).toMatchObject({ dedos: null, marcas: [{ corda: 5, casa: 0 }, ...[6, 4, 3, 2, 1].map((corda) => ({ corda }))] });
  });
  it('uma nota por vez usa um dedo por casa', () => {
    const todas = [{ casa: 0 }, { casa: 2 }, { casa: 3 }];
    expect(poseDasNotas([{ corda: 5, casa: 3 }], todas)).toMatchObject({ posicao: 2, dedos: [{ dedo: 2 }] });
    expect(poseDasNotas([{ corda: 5, casa: 0 }], todas)).toMatchObject({ dedos: [], marcas: [{ corda: 5, casa: 0 }] });
    expect(poseDasNotas([{ corda: 1, casa: 7 }], [{ casa: 1 }, { casa: 7 }])).toMatchObject({ posicao: 4, dedos: [{ dedo: 4 }] });
  });
  it('diz a posição em palavras', () => {
    expect(dizerPose(poseDoAcorde([X, X, 3, 2, 1, 1]))).toBe('Dedo 1 (indicador): casa 1, pestana da corda 2 à 1. Dedo 2 (médio): casa 2, corda 3. Dedo 3 (anelar): casa 3, corda 4. Não se tocam: cordas 6 e 5.');
  });
});
