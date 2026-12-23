import type { PerguntaTom } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { acordesParaVer, distancia, enunciado, explicar } from './mudar-tom';

const p = (x: Partial<PerguntaTom>): PerguntaTom => ({ id: 't1', tipo: 'mudar', de: 'G', para: 'A', semitons: 2, acorde: 'Em', musica: null, opcoes: ['F#m', 'Dm', 'Gm', 'Fm'], certa: 'F#m', ...x });

describe('mudar de tom', () => {
  it('diz a distância em tons', () => {
    expect([1, -1, 2, -3, 4, 5, 7].map(distancia)).toEqual(['sobe meio tom', 'desce meio tom', 'sobe 1 tom', 'desce 1 tom e meio', 'sobe 2 tons', 'sobe 2 tons e meio', 'sobe 3 tons e meio']);
  });
  it('faz a pergunta de cada tipo', () => {
    expect(enunciado(p({}))).toBe('A cifra está em G e o culto é em A. No lugar de Em, você toca:');
    expect(enunciado(p({ musica: 'Grande Deus' }))).toBe('"Grande Deus" está em G. Se o culto pedir em A, no lugar de Em você toca:');
    expect(enunciado(p({ tipo: 'soar', acorde: 'D', certa: 'E' }))).toBe('Capotraste na casa 2. Você faz a forma de D. Que acorde soa?');
    expect(enunciado(p({ tipo: 'casa', acorde: null, certa: 'casa 2' }))).toBe('O culto é em A e você quer usar as formas de G. Em que casa vai o capotraste?');
  });
  it('explica a conta', () => {
    expect(explicar(p({}))).toBe('De G para A sobe 1 tom. Todos os acordes andam igual: Em vira F#m.');
    expect(explicar(p({ tipo: 'soar', acorde: 'D', certa: 'E' }))).toBe('Cada casa sobe meio tom. Na casa 2 sobe 1 tom: D soa E.');
    expect(explicar(p({ tipo: 'casa', acorde: null, certa: 'casa 2' }))).toBe('De G para A sobe 1 tom, meio tom por casa: casa 2.');
  });
});

it('mostra no instrumento o acorde de antes e o de depois, e abre no que se toca', () => {
  expect(acordesParaVer(p({ de: 'D', para: 'E', acorde: 'G', certa: 'A' }))).toEqual({ abre: 1, acordes: [{ rotulo: 'Em D: G', acorde: 'G' }, { rotulo: 'Em E: A', acorde: 'A' }] });
});

it('com o capotraste, mostra a forma que se faz e o acorde que soa', () => {
  expect(acordesParaVer(p({ tipo: 'soar', acorde: 'Em', certa: 'F#m' }))).toEqual({ abre: 0, acordes: [{ rotulo: 'A forma: Em', acorde: 'Em' }, { rotulo: 'O que soa: F#m', acorde: 'F#m' }] });
  expect(acordesParaVer(p({ tipo: 'casa', de: 'D', para: 'E', acorde: null, certa: 'casa 2' }))).toEqual({ abre: 0, acordes: [{ rotulo: 'A forma: D', acorde: 'D' }, { rotulo: 'O que soa: E', acorde: 'E' }] });
});
