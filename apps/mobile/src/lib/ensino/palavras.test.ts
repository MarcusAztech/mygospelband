import { describe, expect, it } from 'vitest';
import { palavrasQueEscaparam } from './palavras';

const pergunta = (termoId: string, certa: number) => ({ termoId, texto: 'Um ___.', certa, explicacao: '', opcoes: ['A', 'B', 'C'].map((x) => ({ rotulo: `${termoId} ${x}` })) });

describe('palavras de músico', () => {
  it('lista só as que a pessoa errou, com o nome certo, para abrir no dicionário', () => {
    const perguntas = [pergunta('tom', 0), pergunta('casa', 2), pergunta('riff', 1)];
    expect(palavrasQueEscaparam(perguntas, [0, 1, 0])).toEqual([{ id: 'casa', nome: 'casa C' }, { id: 'riff', nome: 'riff B' }]);
    expect(palavrasQueEscaparam(perguntas, [0, 2, 1])).toEqual([]);
  });
});
