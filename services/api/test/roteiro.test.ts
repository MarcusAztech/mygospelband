import { duracaoLegivel, montarRoteiro } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { segundosDaMusica } from '../src/servicos/roteiro.js';

describe('roteiro do culto', () => {
  it('intercala momentos e músicas e calcula o início de cada item', () => {
    const r = montarRoteiro(
      [
        { posicao: 0, titulo: 'Abertura', duracaoMin: 5 },
        { posicao: 2, titulo: 'Palavra', duracaoMin: 40 },
        { posicao: 0, titulo: 'Oração', duracaoMin: 3 },
        { posicao: 7, titulo: 'Encerramento' },
      ],
      [
        { titulo: 'A', tom: 'G', duracaoSegundos: 270 },
        { titulo: 'B', tom: null, duracaoSegundos: null },
      ],
    );
    expect(r.itens.map((i) => [i.tipo === 'musica' ? `♪${i.titulo}` : i.titulo, i.inicioMin])).toEqual([
      ['Abertura', 0], ['Oração', 5], ['♪A', 8], ['♪B', 13], ['Palavra', 18], ['Encerramento', 58],
    ]);
    expect(r.totalMin).toBe(58);
    expect(r.itens[3]).toMatchObject({ tipo: 'musica', estimado: true, minutos: 5 });
  });

  it('duração legível e segundos pelo mapa', () => {
    expect(duracaoLegivel(45)).toBe('45 min');
    expect(duracaoLegivel(75)).toBe('1h15');
    expect(duracaoLegivel(120)).toBe('2h');
    const versao = { id: '01a29aaf-544b-7744-9c42-90ec6fa8b7e1', nome: 'Ao vivo', interprete: null, tom: null, bpm: 60, compasso: '4/4',
      duracaoSegundos: null, links: [], observacoes: null,
      mapa: [{ parte: 'Verso', vezes: 2, compassos: 8 }, { parte: 'Refrão', vezes: 1, compassos: 4 }] };
    expect(segundosDaMusica({ musicaId: versao.id, titulo: 'X', tom: null, ordem: 1, versao } as never)).toBe(80);
    expect(segundosDaMusica({ musicaId: versao.id, titulo: 'X', tom: null, ordem: 1, versao: null })).toBeNull();
  });
});
