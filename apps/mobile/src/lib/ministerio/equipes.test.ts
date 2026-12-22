import { describe, expect, it } from 'vitest';
import { fraseDaEquipe } from './equipes-dados';

describe('equipe escalada', () => {
  it('diz quantos entraram e quem ficou de fora por não poder', () => {
    expect(fraseDaEquipe({ escalados: 3, pulados: [
      { nome: 'Bia Lima', funcao: 'Teclado', motivo: 'indisponivel' }, { nome: 'Ana', funcao: 'Voz', motivo: 'ja_escalado' },
    ] })).toBe('3 entraram na escala. Ficou de fora: Bia (Teclado, marcou que não pode).');
    expect(fraseDaEquipe({ escalados: 0, pulados: [] })).toBe('Ninguém novo entrou.');
    expect(fraseDaEquipe({ escalados: 1, pulados: [{ nome: 'Caio', funcao: 'Baixo', motivo: 'no_limite' }] }))
      .toBe('1 entrou na escala. Ficou de fora: Caio (Baixo, chegou no limite do mês).');
  });
});
