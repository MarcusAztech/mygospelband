import { detalheDoEncontro, encontrosSemCulto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';

describe('encontros fixos sem culto', () => {
  const encontros = [{ dia: 0, hora: '19:00', nome: 'Culto de domingo' }, { dia: 4, hora: '20:00', nome: 'Ensaio', tipo: 'ensaio' as const }];
  const agora = new Date('2026-12-22T12:00:00Z'); // terça

  it('lista os das próximas 2 semanas que ainda não têm culto', () => {
    const faltam = encontrosSemCulto(encontros, [{ data: '2026-12-27T22:00:00Z' }], agora);
    expect(faltam.map((f) => [f.data.toISOString(), f.encontro.nome])).toEqual([
      ['2026-12-24T23:00:00.000Z', 'Ensaio'],
      ['2026-12-31T23:00:00.000Z', 'Ensaio'],
      ['2027-01-03T22:00:00.000Z', 'Culto de domingo'],
    ]);
  });

  it('culto em outro horário não conta como criado', () => {
    expect(encontrosSemCulto(encontros, [{ data: '2026-12-27T21:00:00Z' }], agora)).toHaveLength(4);
  });

  it('descreve o horário fixo com tipo e chegada', () => {
    expect(detalheDoEncontro({ nome: 'Culto de domingo' })).toBe('Culto de domingo');
    expect(detalheDoEncontro({ nome: 'Quinta', tipo: 'ensaio', chegadaMin: 15 })).toBe('Quinta · ensaio · chegar 15 min antes');
    expect(detalheDoEncontro({ nome: 'Ensaio geral', tipo: 'ensaio' })).toBe('Ensaio geral');
  });
});
