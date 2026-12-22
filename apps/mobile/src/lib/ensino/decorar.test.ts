import type { TrechoParaDecorar } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { comecarFolha, conferirDecorado, fraseDeDecorar, nomeDoTrecho, notaDeDecorar } from './decorar';

const o = (nome: string) => ({ nome, notas: [60, 64, 67] });
const t: TrechoParaDecorar = { id: '1', parte: 'Refrão', pedaco: 1, pedacos: 1, vezes: 1, opcoes: [o('C'), o('D'), o('Em'), o('G')], certos: [3, 1, 2, 0], dados: [] };

describe('decorar a música', () => {
  it('começa com os lugares dados escritos e no primeiro vazio', () => {
    expect(comecarFolha(t)).toEqual({ escritos: [null, null, null, null], lugar: 0 });
    expect(comecarFolha({ ...t, dados: [0, 2] })).toEqual({ escritos: [3, null, 2, null], lugar: 1 });
  });
  it('confere todos, mas só conta os que estavam escondidos', () => {
    expect(conferirDecorado(t, [3, 1, 0, 0], false)).toEqual({ certos: [true, true, false, true], pontos: 3, de: 4 });
    expect(conferirDecorado({ ...t, dados: [0, 2] }, [3, 0, 2, 0], false)).toEqual({ certos: [true, false, true, true], pontos: 1, de: 2 });
  });
  it('olhar quando era para lembrar vale metade', () => {
    expect(conferirDecorado(t, [3, 1, 2, 0], true)).toMatchObject({ pontos: 2, de: 4 });
  });
  it('a nota junta os trechos pelo número de acordes', () => {
    expect(notaDeDecorar([{ pontos: 4, de: 4 }, { pontos: 1, de: 4 }])).toBe(63);
    expect(notaDeDecorar([])).toBe(0);
  });
  it('diz a parte, o pedaço e quantas vezes toca', () => {
    expect(nomeDoTrecho(t, 0, 2)).toBe('Refrão');
    expect(nomeDoTrecho({ ...t, pedaco: 2, pedacos: 2 }, 0, 2)).toBe('Refrão, pedaço 2 de 2');
    expect(nomeDoTrecho({ ...t, parte: null }, 1, 3)).toBe('Trecho 2 de 3');
  });
  it('no fim, aponta a parte que mais escapou', () => {
    const verso = { ...t, parte: 'Verso' };
    expect(fraseDeDecorar([t, verso], [{ pontos: 4, de: 4 }, { pontos: 1, de: 4 }])).toBe('Onde mais escapou: Verso. Toque só essa parte algumas vezes e volte aqui.');
    expect(fraseDeDecorar([t, verso], [{ pontos: 4, de: 4 }, { pontos: 4, de: 4 }])).toBe('Tudo de cabeça. Agora toque a música inteira com a cifra virada para baixo.');
    // Sem nome de parte, não inventa um.
    expect(fraseDeDecorar([{ ...t, parte: null }], [{ pontos: 0, de: 4 }])).toBe('Olhe de novo com calma e procure o que se repete.');
  });
});
