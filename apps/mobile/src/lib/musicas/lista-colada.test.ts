import { CriarMusicasEmLote } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { lerListaColada, lerTomEscrito, musicaDaLinha, situacoes } from './lista-colada';

const curto = (texto: string, artistaPrimeiro = false) =>
  lerListaColada(texto, artistaPrimeiro).map((l) => [l.titulo, l.interprete, l.tom, l.bpm]);

describe('lista de músicas colada', () => {
  it('lê lista de mensagem: número, marcador, traço e tom entre parênteses', () => {
    expect(curto('1. Canção Um - Banda Tal - G\n2) *Canção Dois* (F#m)\n\n• Canção Três – Cantora (Bb)\n- Canção Quatro\n10 - Canção Cinco')).toEqual([
      ['Canção Um', 'Banda Tal', 'G', null], ['Canção Dois', '', 'F#m', null], ['Canção Três', 'Cantora', 'Bb', null], ['Canção Quatro', '', null, null], ['Canção Cinco', '', null, null],
    ]);
  });

  it('lê planilha com e sem cabeçalho, em qualquer ordem de colunas', () => {
    expect(curto('Tom\tArtista\tMúsica\tBPM\nG\tBanda\tCanção Um\t72\n\t\tCanção Dois\t')).toEqual([['Canção Um', 'Banda', 'G', 72], ['Canção Dois', '', null, null]]);
    expect(curto('Canção Um\tBanda\tam\t72 bpm\nCanção Dois\t\tD')).toEqual([['Canção Um', 'Banda', 'Am', 72], ['Canção Dois', '', 'D', null]]);
    expect(curto('Título;Artista;Tom\nCanção Um;Banda;G')).toEqual([['Canção Um', 'Banda', 'G', null]]);
  });

  it('o nome da música nunca vira tom nem andamento, e o artista pode vir primeiro', () => {
    expect(curto('A\n139\n7 Trombetas - Banda')).toEqual([['A', '', null, null], ['139', '', null, null], ['7 Trombetas', 'Banda', null, null]]);
    expect(curto('Banda Tal - Canção Um - G', true)).toEqual([['Canção Um', 'Banda Tal', 'G', null]]);
  });

  it('guarda o link e mostra o que não entendeu', () => {
    expect(lerListaColada('Canção | Banda | https://youtu.be/abc | domingo')[0]).toMatchObject({ link: 'https://youtu.be/abc', sobra: ['domingo'] });
    expect(lerListaColada('Canção | javascript:alert(1)')[0]!.link).toBeNull();
  });

  it('lê o tom do jeito que as pessoas escrevem', () => {
    expect(['g', 'Tom: Bb', 'bbm', 'C♯m', 'GM', 'H', 'Em casa'].map(lerTomEscrito)).toEqual(['G', 'Bb', 'Bbm', 'C#m', 'G', null, null]);
  });

  it('marca o que a igreja já tem e o que se repete', () => {
    expect(situacoes(lerListaColada('Está Feito\nNova\nnova'), ['esta feito'])).toEqual(['ja tem', 'nova', 'repetida na lista']);
  });

  it('o que sai daqui passa na conferência da API', () => {
    const itens = lerListaColada(`Canção Um - ${'B'.repeat(200)} - G\nCanção Dois`).map((l) => musicaDaLinha(l, 'Composição da igreja'));
    expect(CriarMusicasEmLote.safeParse({ itens }).success).toBe(true);
    expect(itens[1]).toMatchObject({ origemDeclarada: 'Composição da igreja', versao: undefined });
  });
});
