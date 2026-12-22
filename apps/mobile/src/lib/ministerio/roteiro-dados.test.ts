import type { ItemRepertorio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { horaPrevista, opcoesDePosicao, roteiroDoCulto, textoDoRoteiro } from './roteiro-dados';

const musica = (titulo: string, ordem: number, versao: Partial<NonNullable<ItemRepertorio['versao']>> | null = null): ItemRepertorio => ({
  musicaId: `00000000-0000-4000-8000-00000000000${ordem}`, titulo, tom: 'G', ordem,
  versao: versao ? { id: '00000000-0000-4000-8000-000000000009', nome: 'Ao vivo', interprete: null, tom: null, bpm: null, compasso: null,
    duracaoSegundos: null, links: [], mapa: [], observacoes: null, ...versao } : null,
});

describe('roteiro do culto no app', () => {
  const culto = {
    data: '2026-12-27T22:00:00.000Z',
    repertorio: [musica('Segunda', 2, { duracaoSegundos: 360 }), musica('Primeira', 1, { bpm: 60, compasso: '4/4', mapa: [{ parte: 'Verso', vezes: 3, compassos: 20 }] })],
  };

  it('usa a ordem do repertório e a duração pelo mapa', () => {
    const r = roteiroDoCulto(culto, [{ posicao: 0, titulo: 'Abertura', duracaoMin: 5 }]);
    expect(r.itens.map((i) => i.titulo)).toEqual(['Abertura', 'Primeira', 'Segunda']);
    expect(r.totalMin).toBe(5 + 4 + 6);
  });

  it('hora prevista, opções de posição e texto para a equipe', () => {
    expect(horaPrevista(culto.data, 75)).toBe('20:15');
    expect(opcoesDePosicao(2).map((o) => o.rotulo)).toEqual(['Antes das músicas', 'Depois da 1ª', 'Depois das músicas']);
    expect(opcoesDePosicao(0).map((o) => o.rotulo)).toEqual(['Início']);
    expect(textoDoRoteiro(culto, [{ posicao: 0, titulo: 'Abertura', duracaoMin: 5, responsavel: 'Pr. João' }, { posicao: 2, titulo: 'Palavra', notas: 'Romanos 8' }]))
      .toBe('*Roteiro · começa às 19:00*\n19:00 Abertura · Pr. João\n19:05 🎵 Primeira (G)\n19:09 🎵 Segunda (G)\n19:15 Palavra\n      Romanos 8\nFim previsto: 19:15');
  });
});
