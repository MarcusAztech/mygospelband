import { describe, expect, it } from 'vitest';
import { sugerir, vagasQueFaltam, type Candidato } from '../src/servicos/sugestao.js';

const c = (membroId: string, instrumentos: Candidato['instrumentos'], vezes = 0, ultima: Date | null = null): Candidato =>
  ({ membroId, nome: membroId, avatar: null, instrumentos, vezes, ultima });

describe('sugestão de escala por rodízio', () => {
  it('vagas da formação menos o que já está na escala', () => {
    expect(vagasQueFaltam('Voz e violão', [], ['Voz'])).toEqual(['violao']);
    expect(vagasQueFaltam('Banda completa', [], ['Voz', 'Bateria'])).toEqual(['voz', 'teclado', 'violao', 'guitarra', 'baixo']);
    expect(vagasQueFaltam(null, ['teclado', 'voz', 'outro', 'teclado'], [])).toEqual(['teclado', 'voz', 'voz']);
  });

  it('quem tocou menos entra; a vaga mais difícil é preenchida primeiro; cada um uma vez', () => {
    const r = sugerir(['voz', 'violao', 'baixo'], [
      c('ana', ['voz', 'violao'], 0), c('bia', ['voz'], 3), c('caio', ['voz'], 1),
    ]);
    // Violão só a Ana toca: ela vai para o violão, e a voz fica com quem tocou menos (Caio).
    expect(r.sugestoes.map((s) => [s.funcao, s.membroId])).toEqual([['Voz', 'caio'], ['Violão', 'ana']]);
    expect(r.semGente).toEqual(['Baixo']);
    expect(r.sugestoes[0]!.motivo).toBe('tocou 1 vez nos últimos 60 dias');
  });

  it('empate: quem está há mais tempo sem tocar', () => {
    const r = sugerir(['teclado'], [c('x', ['teclado'], 0, new Date('2026-12-01')), c('y', ['teclado'], 0, new Date('2026-10-01'))]);
    expect(r.sugestoes[0]!.membroId).toBe('y');
    expect(r.sugestoes[0]!.motivo).toMatch(/^não toca desde /);
  });
});
