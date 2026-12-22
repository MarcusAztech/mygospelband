import { acordesPorParte, type ItemRepertorio, type Letra, type Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { decodificar, ehChordPro, gravarChordPro, lerChordPro, livroDaIgreja, livroDoCulto, separarMusicas, nomeDeArquivo } from './chordpro';

const ARQUIVO = `\uFEFF{title: Canção de Exemplo}
{key: Bb}\r
{capo: 3}
# anotação de quem digitou
{c: Verso 1}
Linha [G]de ex[D/F#]emplo
{soc}
[Em]Outra [C]linha
{eoc}
{start_of_bridge: label="Ponte final"}
[Am]Mais uma
{end_of_bridge}
{chorus}`;

describe('ChordPro', () => {
  it('vira a cifra do app, com partes, tom e capotraste', () => {
    expect(lerChordPro(ARQUIVO)).toEqual({
      tom: 'Bb', capotraste: 3,
      conteudo: '[Verso 1]\nLinha [G]de ex[D/F#]emplo\n\n[Refrão]\n[Em]Outra [C]linha\n\n[Ponte final]\n[Am]Mais uma\n\n[Refrão]',
    });
  });

  it('deixa texto comum como está e só reconhece as marcas do formato', () => {
    const comum = '[Verso]\nG     D\nLinha comum';
    expect(ehChordPro(comum)).toBe(false);
    expect(ehChordPro('{só uma observação}')).toBe(false);
    expect(lerChordPro(comum)).toEqual({ conteudo: comum, tom: null, capotraste: null });
  });

  it('lê o tom escrito de outros jeitos', () => {
    expect(['Am', 'F# minor', 'bbmin', 'E', 'H', ''].map((t) => lerChordPro(`{key: ${t}}\nx`).tom)).toEqual(['Am', 'F#m', 'Bbm', 'E', null, null]);
    expect(lerChordPro('{meta: key D}\nx').tom).toBe('D');
  });

  it('grava e lê de volta sem perder acorde nem parte', () => {
    const conteudo = '[Verso]\nG         D/F#\nPalavra aqui e ali\n\n[Refrão]\n[Em]Outra [C]linha\n\n[Final]\nG  D | 2x';
    const texto = gravarChordPro({ titulo: 'Canção {nova}', autores: ['Fulana', 'Beltrano'], interprete: null, conteudo, tom: 'G', bpm: 72, compasso: '6/8' });
    expect(texto).toContain('{title: Canção  nova}\n{composer: Fulana}\n{composer: Beltrano}\n{key: G}\n{tempo: 72}\n{time: 6/8}\n');
    expect(texto).toContain('{start_of_chorus: Refrão}\n[Em]Outra [C]linha\n{end_of_chorus}\n\n{comment: Final}');
    const volta = lerChordPro(texto);
    expect(volta.tom).toBe('G');
    expect(acordesPorParte(volta.conteudo)).toEqual(acordesPorParte(conteudo));
  });

  it('abre arquivo antigo de Windows com os acentos certos', () => {
    expect(decodificar(new Uint8Array([0x63, 0x61, 0x6e, 0xe7, 0xe3, 0x6f]).buffer)).toBe('canção');
    expect(decodificar(new TextEncoder().encode('canção').buffer as ArrayBuffer)).toBe('canção');
  });

  it('junta a igreja inteira por ordem de nome e o culto no tom dele', () => {
    const v = (id: string, tom: string | null) => ({ id, interprete: null, bpm: null, compasso: null, tom });
    const letras = [{ versaoId: 'z', conteudo: '[G]Zelo', tom: 'G' }, { versaoId: 'a', conteudo: '[D]Água', tom: null }, { versaoId: 'r', conteudo: null, tom: 'C' }] as Letra[];
    const musicas = [{ titulo: 'Zelo', autores: ['Ana'], versoes: [v('z', 'G'), v('r', 'C')] }, { titulo: 'Água', autores: [], versoes: [v('a', 'D')] }] as unknown as Musica[];
    expect(separarMusicas(livroDaIgreja(musicas, letras))).toEqual(['{title: Água}\n\n[D]Água\n', '\n{title: Zelo}\n{composer: Ana}\n{key: G}\n\n[G]Zelo\n']);
    const culto = [{ ordem: 2, titulo: 'Água', tom: 'E', versao: v('a', 'D') }, { ordem: 1, titulo: 'Zelo', tom: 'Bb', versao: v('z', 'G') }, { ordem: 3, titulo: 'Sem versão', tom: 'C', versao: null }] as unknown as ItemRepertorio[];
    // Sem saber o tom em que "Água" foi escrita, os acordes saem como estão e o tom não é informado.
    expect(livroDoCulto(culto, letras)).toBe('{title: Zelo}\n{key: Bb}\n\n[Bb]Zelo\n\n{new_song}\n{title: Água}\n\n[D]Água\n');
  });

  it('dá um nome de arquivo que qualquer sistema aceita', () => {
    expect([nomeDeArquivo('Canção: nº 2/3?'), nomeDeArquivo('???')]).toEqual(['Cancao n 2 3', 'cifra']);
  });
});
