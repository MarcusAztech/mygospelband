import { describe, expect, it } from 'vitest';
import { visaoInicial, visaoPossivel } from './visao';

const e = (usuarioId: string, funcao: string, confirmacao = 'confirmado') => ({ usuarioId, funcao, confirmacao }) as Parameters<typeof visaoInicial>[0][number];

describe('o que cada um vê em Acompanhar', () => {
  it('só quem está apenas cantando começa na letra', () => {
    const escala = [e('ana', 'Voz'), e('beto', 'Voz'), e('beto', 'Violão'), e('caio', 'Baixo'), e('dani', 'Voz', 'recusado')];
    expect(['ana', 'beto', 'caio', 'dani', undefined].map((u) => visaoInicial(escala, u))).toEqual(['letra', 'cifra', 'cifra', 'cifra', 'cifra']);
  });
  it('música sem partitura volta para a cifra', () => {
    expect(visaoPossivel('partitura', false)).toBe('cifra');
    expect(visaoPossivel('partitura', true)).toBe('partitura');
  });
});
