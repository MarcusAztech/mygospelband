import type { ItemRepertorio, Letra, Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { holyricsDaIgreja, holyricsDoCulto, lerHolyrics } from './holyrics';

const letra = (versaoId: string, conteudo: string | null) => ({ versaoId, conteudo, tom: 'G' }) as unknown as Letra;
const v = (id: string, tom: string, interprete: string | null = null) => ({ id, tom, interprete, bpm: 72 });

describe('letras para o Holyrics', () => {
  it('leva cada tela como um slide, sem acordes nem nome de parte, na ordem do culto', () => {
    const culto = [
      { ordem: 2, titulo: 'Água', tom: null, versao: v('a', 'D') }, { ordem: 1, titulo: 'Zelo', tom: 'A', versao: v('z', 'G', 'Ana') },
      { ordem: 3, titulo: 'Sem letra', tom: 'C', versao: v('s', 'C') }, { ordem: 4, titulo: 'Sem versão', tom: 'C', versao: null },
      { ordem: 5, titulo: 'Zelo', tom: 'B', versao: v('z', 'G', 'Ana') },
    ] as unknown as ItemRepertorio[];
    expect(holyricsDoCulto(culto, [letra('a', 'Á[D]gua'), letra('z', '[Verso]\n[G]Linha um\nLinha [C]dois\n\n[Refrão]\nLinha três\n\n[Refrão]'), letra('s', null)])).toEqual([
      { title: 'Zelo', artist: 'Ana', key: 'A', bpm: 72, lyrics: { paragraphs: [{ text: 'Linha um\nLinha dois' }, { text: 'Linha três' }, { text: 'Linha três' }] } },
      { title: 'Água', key: 'D', bpm: 72, lyrics: { paragraphs: [{ text: 'Água' }] } },
    ]);
  });

  it('junta versões de mesma letra e mantém as diferentes', () => {
    const musicas = [{ titulo: 'Zelo', autores: ['Ana', 'Rui'], versoes: [v('1', 'G'), v('2', 'A'), v('3', 'A', 'Rui')] }, { titulo: 'Água', autores: [], versoes: [v('4', 'C')] }] as unknown as Musica[];
    const saida = holyricsDaIgreja(musicas, [letra('1', '[G]Um'), letra('2', '[A]Um'), letra('3', 'Dois'), letra('4', '[Solo]\n[C] [G]')]);
    expect(saida.map((m) => [m.title, m.author, m.key, m.lyrics.paragraphs[0]!.text])).toEqual([['Zelo', 'Ana, Rui', 'G', 'Um'], ['Zelo', 'Ana, Rui', 'A', 'Dois']]);
  });

  it('lê o que o Holyrics exporta: tira a ficha, entende as partes e pula o que não tem letra', () => {
    const slides = (...t: string[]) => ({ paragraphs: t.map((text) => ({ text, text_with_comment: `${text}//(4x)` })) });
    const arquivo = `\uFEFF${JSON.stringify([
      { title: 'Zelo', artist: 'Ana', author: 'Ana, Rui / Ana', key: 'G#m', bpm: 72.0, lyrics: slides('Título: Zelo\nArtista: Ana\nTom: G#m', '[Verso 1]\r\nLinha um \r\n\r\nLinha dois', '[Refrão][2x]\nLinha três', '[Ponte] (3 Vezes)', '[Refrão]') },
      { title: 'Só ficha', lyrics: slides('Título: Só ficha') }, { title: '', lyrics: slides('la') }, { title: 'Sem slides' }, null,
      { title: 'Água', artist: '', key: 'Sol', bpm: 0, lyrics: slides('Tom: maior que a dor') },
    ])}`;
    expect(lerHolyrics(arquivo)).toEqual([
      { titulo: 'Zelo', interprete: 'Ana', autores: ['Ana', 'Rui'], tom: 'G#m', bpm: 72, compasso: null, capotraste: null, tomPelosAcordes: false, soLetra: true,
        conteudo: '[Verso 1]\nLinha um\nLinha dois\n\n[Refrão 2x]\nLinha três\n\n[Ponte 3x]\n\n[Refrão]' },
      { titulo: 'Água', interprete: null, autores: [], tom: null, bpm: null, compasso: null, capotraste: null, tomPelosAcordes: false, soLetra: true, conteudo: 'Tom: maior que a dor' },
    ]);
  });

  it('não confunde cifra comum com arquivo do Holyrics', () => {
    expect([lerHolyrics('[Verso]\n[G]la'), lerHolyrics('{title: Um}\n[G]la'), lerHolyrics('la')]).toEqual([null, null, null]);
  });

  it('o arquivo que o app baixa volta igual', () => {
    const culto = [{ ordem: 1, titulo: 'Zelo', tom: 'A', versao: v('z', 'G', 'Ana') }] as unknown as ItemRepertorio[];
    expect(lerHolyrics(JSON.stringify(holyricsDoCulto(culto, [letra('z', '[G]Um\n\nDois')])))).toMatchObject([{ titulo: 'Zelo', interprete: 'Ana', tom: 'A', bpm: 72, conteudo: 'Um\n\nDois' }]);
  });
});
