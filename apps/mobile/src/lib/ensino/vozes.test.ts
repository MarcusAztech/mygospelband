import type { AcordeEmVozes } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { exercicioDaLinha, naipeDaVoz, outrasVozes, sonsDoCoro } from './vozes';

const acorde = (soprano: number, contralto: number, tenor: number, baixo: number): AcordeEmVozes => ({ acorde: 'G', romano: 'I', soprano, contralto, tenor, baixo });
const acordes = [acorde(71, 62, 55, 43), acorde(69, 62, 54, 50)];

describe('cantar em vozes', () => {
  it('sugere o naipe pela extensão medida', () => {
    expect(naipeDaVoz({ grave: 60, aguda: 81 })).toBe('soprano');
    expect(naipeDaVoz({ grave: 53, aguda: 72 })).toBe('contralto');
    expect(naipeDaVoz({ grave: 47, aguda: 67 })).toBe('tenor');
    expect(naipeDaVoz({ grave: 40, aguda: 60 })).toBe('baixo');
  });

  it('a linha vira exercício: com a referência, ou achando a nota no meio das outras', () => {
    const so = exercicioDaLinha(acordes, 'tenor', false);
    expect([so.notas, so.referencia]).toEqual([[55, 54], 'nota']);
    expect(exercicioDaLinha(acordes, 'tenor', true).referencia).toBe('nenhuma');
    expect(outrasVozes(acordes, 'tenor')).toEqual([[71, 62, 43], [69, 62, 50]]);
  });

  it('no coro, a minha voz sai mais forte', () => {
    const sons = sonsDoCoro(acordes, 'contralto');
    expect(sons).toHaveLength(8);
    const minhas = sons.filter((s) => s.nota === 62);
    expect(minhas.map((s) => s.em)).toEqual([0, 1.5]);
    for (const s of sons) expect(s.volume).toBe(s.nota === 62 ? 0.3 : 0.1);
  });
});
