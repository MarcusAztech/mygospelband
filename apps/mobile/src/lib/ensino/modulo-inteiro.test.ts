import type { AulaAberta, Trilha } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { faltaNoModulo, itensDoModulo, moduloDaAula, resultadoDoModulo } from './modulo-inteiro';

const aula = (id: string) => ({ id, titulo: id, minutos: 6 });
const modulos = [{ id: 'baixo-1', titulo: 'Cordas soltas', aulas: ['baixo-1-1', 'baixo-1-2', 'baixo-1-3'].map(aula) }, { id: 'baixo-2', titulo: 'A nota do acorde', aulas: [aula('baixo-2-1')] }];
const trilhas = [{ instrumento: 'baixo', modulos }] as unknown as Trilha[];
const feitas = (...ids: string[]) => ids.map((aulaId) => ({ aulaId, concluida: true }));

it('acha o módulo da aula e o que falta nele, contando a que acabou de passar', () => {
  expect(moduloDaAula(trilhas, 'baixo-1-2')?.id).toBe('baixo-1');
  expect(moduloDaAula(trilhas, 'voz-1-1')).toBeNull();
  expect(faltaNoModulo(modulos[0]!, feitas('baixo-1-1', 'baixo-1-3')).map((a) => a.id)).toEqual(['baixo-1-2']);
  expect(faltaNoModulo(modulos[0]!, [...feitas('baixo-1-1'), { aulaId: 'baixo-1-2', concluida: false }], 'baixo-1-3').map((a) => a.id)).toEqual(['baixo-1-2']);
  expect(faltaNoModulo(modulos[0]!, feitas('baixo-1-1', 'baixo-1-3'), 'baixo-1-2')).toEqual([]);
});

it('de cada aula vem o último exercício, que é o mais completo, e afinar não conta', () => {
  const aberta = (id: string, ...tipos: string[]) => ({ ...aula(id), exercicios: tipos.map((tipo, i) => ({ id: `${i}`, tipo })) }) as unknown as AulaAberta;
  expect(itensDoModulo([aberta('baixo-1-1', 'cordas', 'afinar'), aberta('baixo-1-2', 'cordas', 'ritmo'), aberta('baixo-1-3', 'afinar')])
    .map((i) => [i.aulaId, i.titulo, i.exercicio.tipo])).toEqual([['baixo-1-1', 'baixo-1-1', 'cordas'], ['baixo-1-2', 'baixo-1-2', 'ritmo']]);
});

it('o resultado diz se o módulo está na mão e quais aulas voltam amanhã', () => {
  expect(resultadoDoModulo(['a', 'b', 'c'], [70, 90, 100])).toEqual({ voltam: [], frase: 'O módulo inteiro está na mão. Pode seguir sem medo.' });
  expect(resultadoDoModulo(['a', 'b', 'c'], [70, 40, null])).toEqual({ voltam: ['b', 'c'], frase: '1 de 3 na mão. O que escapou volta amanhã no seu treino.' });
  expect(resultadoDoModulo(['a', 'b'], [10, 40]).frase).toBe('Tudo junto é mais difícil mesmo. As aulas voltam amanhã no seu treino, uma por vez.');
});
