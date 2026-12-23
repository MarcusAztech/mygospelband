import { describe, expect, it } from 'vitest';
import { avaliarSequencia, notaDaCorda } from './avaliacao';
import { momentosDe } from './aula-no-instrumento';
import { exercicioDoDedilhado, falarDesenho, nomeNosAcordes, notaDaVez, quadroDoDedilhado } from './dedilhado';

const G = { nome: 'G', casas: [3, 2, 0, 0, 0, 3] };
const D = { nome: 'D', casas: [null, null, 0, 2, 3, 2] };
const E = { nome: 'E', casas: [0, 2, 2, 1, 0, 0] };
const PIMA = ['P', 'I', 'M', 'A'] as const;

describe('exercício de dedilhado', () => {
  it('o polegar toca a corda mais grossa que soa; os outros, a 3ª, a 2ª e a 1ª', () => {
    const ex = exercicioDoDedilhado({ dedos: [...PIMA] }, [G, D]);
    expect(ex.notas.map((n) => [n.corda, n.casa])).toEqual([[6, 3], [3, 0], [2, 0], [1, 3], [4, 0], [3, 2], [2, 3], [1, 2]]);
  });
  it('cada nota diz o acorde e o dedo', () => {
    expect(exercicioDoDedilhado({ dedos: [...PIMA] }, [G, D]).notas.map((n) => n.legenda).slice(3, 5)).toEqual(['G, anelar', 'D, polegar']);
  });
  it('tocar na ordem dá nota 100', () => {
    const ex = exercicioDoDedilhado({ dedos: [...PIMA] }, [G, D]);
    const toques = ex.notas.map((n, i) => ({ tipo: 'toque' as const, nota: notaDaCorda(ex.afinacao, n.corda, n.casa), t: i * 500 }));
    expect(avaliarSequencia(ex, toques)).toMatchObject({ terminou: true, nota: 100 });
  });
  it('escreve as notas como o acorde pede', () => {
    expect(nomeNosAcordes([G, E])(56)).toBe('Sol#');
  });
  it('diz o desenho por extenso', () => {
    expect(falarDesenho([...PIMA])).toBe('polegar, indicador, médio, anelar');
  });
  it('ao ouvir, diz que acorde a mão segura, que corda soa e com que dedo', () => {
    const quadro = quadroDoDedilhado({ dedos: [...PIMA] }, [G, D]);
    const vezes = momentosDe(quadro).map((m) => notaDaVez({ dedos: [...PIMA] }, [G, D], m.vez!));
    expect(vezes).toHaveLength(8);
    expect(vezes[0]).toEqual({ acorde: G, dedo: 'P', onde: { corda: 6, casa: 3 }, frase: 'G: polegar na 6ª corda' });
    expect(vezes[7]).toEqual({ acorde: D, dedo: 'A', onde: { corda: 1, casa: 2 }, frase: 'D: anelar na 1ª corda' });
  });
});
