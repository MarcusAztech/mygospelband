import { PraticaLivre, type TreinosRapidos } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { rapidoParaSeguir, RAPIDOS, separarTreinos, situacaoDoTreino } from './treinos-rapidos';

const item = (x: Partial<TreinosRapidos['itens'][number]>): TreinosRapidos['itens'][number] => ({ tipo: 'tom', minutos: 2, paraMim: true, nivel: 1, ultima: null, vezes: 0, ...x });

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

describe('treinos do instrumento da pessoa', () => {
  it('separa os dela dos outros, cada grupo na ordem que veio', () => {
    const itens = [item({ tipo: 'ouvido' }), item({ tipo: 'tom', paraMim: false }), item({ tipo: 'ritmo' }), item({ tipo: 'trocas', paraMim: false })];
    const { meus, outros } = separarTreinos(itens);
    expect([meus.map((i) => i.tipo), outros.map((i) => i.tipo)]).toEqual([['ouvido', 'ritmo'], ['tom', 'trocas']]);
  });
});

describe('treino rápido quando o plano do dia acaba', () => {
  const feita = { tipo: 'aula', aulaId: 'baixo-1-1', titulo: 'x', instrumento: 'baixo', minutos: 5, motivo: '', feito: true, nota: 80 } as const;
  const plano = { metaMinutos: 10, minutosFeitos: 5, precisaNivelar: false, itens: [feita] };
  const rapidos: TreinosRapidos = { hoje: '2026-12-22', itens: [item({ tipo: 'ritmo', minutos: 4 }), item({})], sugestao: 'tom' };
  it('oferece a sugestão só quando falta meta e não falta nada do plano', () => {
    expect(rapidoParaSeguir(plano, rapidos)).toMatchObject({ tipo: 'tom', minutos: 2, nome: 'Mudar de tom', rota: '/mudar-tom' });
    expect(rapidoParaSeguir({ ...plano, minutosFeitos: 10 }, rapidos)).toBeNull();
    expect(rapidoParaSeguir({ ...plano, itens: [feita, { ...feita, feito: false, nota: null }] }, rapidos)).toBeNull();
    expect(rapidoParaSeguir({ ...plano, precisaNivelar: true }, rapidos)).toBeNull();
  });
  it('sem sugestão ou sem resposta, não oferece nada', () => {
    expect(rapidoParaSeguir(plano, { ...rapidos, sugestao: null })).toBeNull();
    expect(rapidoParaSeguir(plano, undefined)).toBeNull();
    expect(rapidoParaSeguir(undefined, rapidos)).toBeNull();
  });
});
