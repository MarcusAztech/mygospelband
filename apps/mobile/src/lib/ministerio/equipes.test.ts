import { describe, expect, it } from 'vitest';
import { encontrosParaCopiar, fraseDaEquipe } from './equipes-dados';

describe('equipe escalada', () => {
  it('diz quantos entraram e quem ficou de fora por não poder', () => {
    expect(fraseDaEquipe({ escalados: 3, pulados: [
      { nome: 'Bia Lima', funcao: 'Teclado', motivo: 'indisponivel' }, { nome: 'Ana', funcao: 'Voz', motivo: 'ja_escalado' },
    ] })).toBe('3 entraram na escala. Ficou de fora: Bia (Teclado, marcou que não pode).');
    expect(fraseDaEquipe({ escalados: 0, pulados: [] })).toBe('Ninguém novo entrou.');
    expect(fraseDaEquipe({ escalados: 1, pulados: [{ nome: 'Caio', funcao: 'Baixo', motivo: 'no_limite' }] }))
      .toBe('1 entrou na escala. Ficou de fora: Caio (Baixo, chegou no limite do mês).');
  });

  it('escolhe de onde copiar: antes deste, do mesmo ministério, com gente, os 3 mais recentes', () => {
    const c = (id: string, dia: number, ministerioId: string | null, escala = [{ membroId: 'a', confirmacao: 'confirmado' }]) =>
      ({ id, data: `2026-12-${String(dia).padStart(2, '0')}T22:00:00.000Z`, ministerioId, escala });
    const lista = [c('1', 1, 'm'), c('2', 6, 'm'), c('3', 8, 'outro'), c('4', 10, 'm', []), c('5', 13, 'm'),
      c('6', 15, 'm', [{ membroId: 'a', confirmacao: 'recusado' }]), c('7', 17, 'm'), c('8', 24, 'm')];
    expect(encontrosParaCopiar(lista, c('8', 24, 'm')).map((x) => x.id)).toEqual(['7', '5', '2']);
    expect(encontrosParaCopiar(lista, c('9', 20, null)).map((x) => x.id)).toEqual(['7', '5', '3']);
  });
});
