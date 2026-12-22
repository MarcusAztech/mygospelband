import { CriarMusicasEmLote } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { comNomes, lerListaColada, lerTomEscrito, linksSemNome, musicaDaLinha, situacoes } from './lista-colada';

const curto = (texto: string, artistaPrimeiro = false) =>
  lerListaColada(texto, artistaPrimeiro).map((l) => [l.titulo, l.interprete, l.tom, l.bpm]);

describe('lista de músicas colada', () => {
  it('tira o link do fim do nome e junta o link que veio na linha de baixo', () => {
    const lido = lerListaColada('Canção Um: https://youtu.be/a\n2. Canção Dois - Banda (G)\nhttps://youtu.be/b\nCanção Três - A https://youtu.be/c');
    expect(lido.map((l) => [l.titulo, l.interprete, l.tom, l.link])).toEqual([
      ['Canção Um', '', null, 'https://youtu.be/a'], ['Canção Dois', 'Banda', 'G', 'https://youtu.be/b'], ['Canção Três', '', 'A', 'https://youtu.be/c'],
    ]);
  });

  it('acha os links sem nome e põe o nome que o site deu', () => {
    const texto = 'Domingo:\n1. https://youtu.be/a\nhttps://youtu.be/b\nhttps://youtu.be/a\nCanção Pronta\nhttps://youtu.be/d';
    expect(linksSemNome(texto)).toEqual(['https://youtu.be/a', 'https://youtu.be/b']);
    const dado = { servico: 'youtube' as const, versao: null };
    const pronto = comNomes(texto, [{ ...dado, url: 'https://youtu.be/a', titulo: 'Vem - Espírito', interprete: 'Banda' }, { ...dado, url: 'https://youtu.be/b', titulo: null, interprete: null }]);
    expect(lerListaColada(pronto).map((l) => [l.titulo, l.interprete, l.link])).toEqual([
      ['Vem - Espírito', 'Banda', 'https://youtu.be/a'], ['Vem - Espírito', 'Banda', 'https://youtu.be/a'], ['Canção Pronta', '', 'https://youtu.be/d'],
    ]);
    expect(linksSemNome(pronto)).toEqual(['https://youtu.be/b']);
    const invertido = comNomes('https://youtu.be/a', [{ ...dado, url: 'https://youtu.be/a', titulo: 'Vem', interprete: 'Banda' }], true);
    expect(lerListaColada(invertido, true)[0]).toMatchObject({ titulo: 'Vem', interprete: 'Banda' });
  });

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
    const links = lerListaColada('Outro Nome https://youtu.be/abcdefghijk\nUma https://youtu.be/bbbbbbbbbbb\nDuas https://youtu.be/bbbbbbbbbbb');
    expect(situacoes(links, [], ['https://www.youtube.com/watch?v=abcdefghijk'])).toEqual(['ja tem', 'nova', 'repetida na lista']);
  });

  it('o que sai daqui passa na conferência da API', () => {
    const itens = lerListaColada(`Canção Um - ${'B'.repeat(200)} - G\nCanção Dois`).map((l) => musicaDaLinha(l, 'Composição da igreja'));
    expect(CriarMusicasEmLote.safeParse({ itens }).success).toBe(true);
    expect(itens[1]).toMatchObject({ origemDeclarada: 'Composição da igreja', versao: undefined });
  });
});
