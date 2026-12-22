import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { soOErro } from './so-o-erro';

const nome = (n: number) => String(n);
const errou = (total: number, ...quais: number[]) => Array.from({ length: total }, (_, i) => quais.includes(i));
const notas = (...n: number[]): Exercicio => ({ id: 'a', tipo: 'notas', instrucao: 'Suba a escala.', notas: n });

describe('treinar só o que errou', () => {
  it('pega a nota com erro e as vizinhas, três vezes seguidas', () => {
    const [parte, ...resto] = soOErro(notas(60, 62, 64, 65, 67, 69), errou(6, 2), nome);
    expect(resto).toEqual([]);
    expect(parte!.rotulo).toBe('62, 64, 65');
    expect(parte!.ex).toMatchObject({ tipo: 'notas', notas: [62, 64, 65, 62, 64, 65, 62, 64, 65] });
  });
  it('erros vizinhos viram um trecho só; erros longe, trechos separados', () => {
    const partes = soOErro(notas(1, 2, 3, 4, 5, 6, 7, 8, 9, 10), errou(10, 0, 5, 7), nome);
    expect(partes.map((p) => p.rotulo)).toEqual(['1, 2', '5, 6, 7, 8, 9']);
  });
  it('no máximo três trechos, os primeiros', () => {
    expect(soOErro(notas(...Array.from({ length: 20 }, (_, i) => i)), errou(20, 0, 5, 10, 15), nome)).toHaveLength(3);
  });
  it('sem erro, ou quando o trecho seria o exercício todo, não oferece', () => {
    expect(soOErro(notas(60, 62, 64, 65), errou(4), nome)).toEqual([]);
    expect(soOErro(notas(60, 62, 64), errou(3, 1), nome)).toEqual([]);
  });
  it('serve para acordes no teclado e nas cordas e para notas no braço, com o nome de cada um', () => {
    const acordes = ['G', 'D', 'Em', 'C', 'G'].map((n, i) => ({ nome: n, notas: [60 + i] }));
    const cifras = ['G', 'D', 'Em', 'C', 'G'].map((n) => ({ nome: n, casas: [0, 0, 0, 0] }));
    expect(soOErro({ id: 'a', tipo: 'progressao', instrucao: 'x', acordes }, errou(5, 0), nome)[0]!.rotulo).toBe('G, D');
    expect(soOErro({ id: 'a', tipo: 'cifras', instrucao: 'x', afinacao: [28, 33, 38, 43], acordes: cifras }, errou(5, 2), nome)[0]!.rotulo).toBe('D, Em, C');
    const braco: Exercicio = { id: 'a', tipo: 'cordas', instrucao: 'x', afinacao: [28, 33, 38, 43], notas: [0, 1, 2, 3].map((casa) => ({ corda: 4, casa })) };
    expect(soOErro(braco, errou(4, 3), nome)[0]!.rotulo).toBe('30, 31');
  });
  it('no canto, o trecho vem uma vez só e a melodia anda junto', () => {
    const canto: Exercicio = { id: 'a', tipo: 'cantar', instrucao: 'x', notas: [48, 50, 52, 53, 55], melodia: [52, 53, 55, 57, 59], toleranciaCents: 50, segundosPorNota: 1 };
    expect(soOErro(canto, errou(5, 4), nome)).toEqual([{ rotulo: '53, 55', ex: { ...canto, instrucao: expect.any(String), notas: [53, 55], melodia: [57, 59] } }]);
  });
  it('exercício de tempo fica com o "mais devagar"', () => {
    expect(soOErro({ id: 'a', tipo: 'ritmo', instrucao: 'x', nota: 60, bpm: 70, batidas: 8 }, errou(8, 2), nome)).toEqual([]);
  });
});
