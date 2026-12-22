import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { equilibrio, textoDaFatia } from './equilibrio';

const musica = (titulo: string, temas: string[], bpm: number | null, vezesRecentes = 0, extra: Partial<Musica> = {}): Musica => ({
  id: titulo, titulo, autores: [], camada: 'igreja', tomOriginal: null, bpm, temas, origemDeclarada: 'teste', versoes: [],
  uso: { ultimaVez: null, ultimoTom: null, proximaVez: null, vezesRecentes }, ...extra,
} as Musica);

describe('equilíbrio do repertório', () => {
  const e = equilibrio([
    musica('B', ['adoracao'], 70), musica('A', ['adoracao', 'ceia'], 72, 3), musica('C', [], null),
    musica('Guardada', ['natal'], 70, 0, { situacao: 'guardada' }), musica('Pública', ['natal'], 70, 0, { camada: 'nosso' }),
  ]);

  it('conta só o que a igreja toca, com a mais tocada na frente', () => {
    expect([e.total, e.semMomento, e.semAndamento]).toEqual([3, 1, 1]);
    expect(e.momentos.map((f) => [f.nome, f.musicas.map((m) => m.titulo), f.tocadas])).toEqual([['Adoração', ['A', 'B'], 1], ['Ceia', ['A'], 1]]);
    expect(e.andamentos.map((f) => [f.nome, f.musicas.length])).toEqual([['Lentas', 2]]);
    expect(e.semNenhuma).toContain('Natal');
  });

  it('diz quantas são tocadas', () => {
    expect(e.momentos.map(textoDaFatia)).toEqual(['2 músicas, 1 tocada nos últimos 6 meses', '1 música, tocada nos últimos 6 meses']);
    expect(textoDaFatia({ chave: 'x', nome: 'X', musicas: [musica('Z', [], 1)], tocadas: 0 })).toBe('1 música, não tocada nos últimos 6 meses');
  });
});
