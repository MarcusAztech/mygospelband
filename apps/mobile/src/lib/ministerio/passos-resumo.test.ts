import { describe, expect, it } from 'vitest';
import { resumoDosPassos, trocarOrdem } from './passos-resumo';

describe('primeiros passos', () => {
  it('resume o que a pessoa fez', () => {
    expect(resumoDosPassos([])).toMatchObject({ total: 0, terminou: false, texto: '' });
    expect(resumoDosPassos([{ titulo: 'A', feito: true }, { titulo: 'B', feito: false }, { titulo: 'C', feito: false }]))
      .toEqual({ feitos: 1, total: 3, proximo: 'B', terminou: false, texto: 'Você fez 1 de 3' });
    expect(resumoDosPassos([{ titulo: 'A', feito: true }])).toMatchObject({ terminou: true, proximo: null, texto: 'Você fez todos os primeiros passos 🎉' });
  });
  it('troca a ordem só de quem mudou', () => {
    const itens = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(trocarOrdem(itens, 'b', -1)).toEqual([['b', 0], ['a', 1]]);
    expect(trocarOrdem(itens, 'c', 1)).toEqual([]);
    expect(trocarOrdem(itens, 'a', -1)).toEqual([]);
  });
});
