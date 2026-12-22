import { describe, expect, it } from 'vitest';
import { instrumentoDeclarado, instrumentoNaEscala } from './treino';

const linha = (usuarioId: string | null, funcao: string, confirmacao: 'pendente' | 'confirmado' | 'recusado' = 'confirmado') => ({ usuarioId, funcao, confirmacao });

describe('instrumento do treino', () => {
  it('vem da função da pessoa na escala do culto', () => {
    expect(instrumentoNaEscala([linha('a', 'Baixo'), linha('b', 'Voz')], 'b')).toBe('voz');
  });
  it('pula função sem trilha e escala recusada', () => {
    expect(instrumentoNaEscala([linha('a', 'Som'), linha('a', 'Violão', 'recusado'), linha('a', 'Teclado', 'pendente')], 'a')).toBe('teclado');
  });
  it('quem não está escalado escolhe na tela', () => {
    expect(instrumentoNaEscala([linha(null, 'Baixo')], 'a')).toBeNull();
  });
});

describe('instrumento que a pessoa disse que toca', () => {
  it('é o primeiro com trilha, em qualquer das igrejas dela', () => {
    expect(instrumentoDeclarado([{ instrumentos: [] }, { instrumentos: ['outro', 'guitarra', 'voz'] }])).toBe('guitarra');
  });
  it('é nulo para quem não disse ou ainda não carregou', () => {
    expect(instrumentoDeclarado([{ instrumentos: ['outro'] }])).toBeNull();
    expect(instrumentoDeclarado(undefined)).toBeNull();
  });
});
