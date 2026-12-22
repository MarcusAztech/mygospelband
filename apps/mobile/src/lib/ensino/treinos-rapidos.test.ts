import { PraticaLivre, type TreinosRapidos } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { RAPIDOS, situacaoDoTreino } from './treinos-rapidos';

const item = (x: Partial<TreinosRapidos['itens'][number]>): TreinosRapidos['itens'][number] => ({ tipo: 'tom', minutos: 2, nivel: 1, ultima: null, vezes: 0, ...x });

describe('treinos rápidos', () => {
  it('toda prática tem nome, texto e tela, sem repetir', () => {
    expect(Object.keys(RAPIDOS).sort()).toEqual([...PraticaLivre.options].sort());
    expect(new Set(Object.values(RAPIDOS).map((r) => r.rota)).size).toBe(PraticaLivre.options.length);
  });
  it('resume onde a pessoa está', () => {
    expect(situacaoDoTreino(item({}), '2026-12-22')).toBe('2 min · ainda não fez');
    expect(situacaoDoTreino(item({ nivel: 2, vezes: 3, ultima: { nota: 85, dia: '2026-12-22' } }), '2026-12-22')).toBe('2 min · nível normal · nota 85 hoje');
    expect(situacaoDoTreino(item({ nivel: 3, vezes: 3, ultima: { nota: 40, dia: '2026-12-21' } }), '2026-12-22')).toBe('2 min · nível difícil · nota 40 ontem');
    expect(situacaoDoTreino(item({ tipo: 'graus', minutos: 1, nivel: null, vezes: 1, ultima: { nota: 70, dia: '2026-11-30' } }), '2026-12-22')).toBe('1 min · nota 70 há 22 dias');
  });
});
