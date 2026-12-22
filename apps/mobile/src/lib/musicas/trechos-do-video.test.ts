import { describe, expect, it } from 'vitest';
import { aproveitar, lerMapaEscrito } from './mapa-da-cifra';
import { lerMomento, linkDoTrecho, mapaComLinks, marcarNoMapa, momentoTexto, semMomentos, videoDaVersao } from './trechos-do-video';

describe('trechos do vídeo', () => {
  it('lê e escreve o momento', () => {
    expect(['0:00', '1:23', '61:05', '1:02:03', '', '1:7', '1:60', 'x'].map(lerMomento)).toEqual([0, 83, 3665, 3723, null, undefined, undefined, undefined]);
    expect([0, 83, 3723].map(momentoTexto)).toEqual(['0:00', '1:23', '1:02:03']);
  });

  it('usa o primeiro link do YouTube da versão', () => {
    expect(videoDaVersao([{ url: 'https://open.spotify.com/track/1' }, { url: 'https://youtu.be/abcdefghijk?si=1' }])).toBe('abcdefghijk');
    expect(videoDaVersao([])).toBeNull();
    expect(linkDoTrecho('abcdefghijk', 83)).toBe('https://www.youtube.com/watch?v=abcdefghijk&t=83s');
  });

  it('lê os capítulos colados do vídeo, com o tempo antes ou depois', () => {
    const esperado = [{ parte: 'Introdução', vezes: 1, noVideo: 0 }, { parte: 'Verso 1', vezes: 1, noVideo: 25 }, { parte: 'Refrão', vezes: 2, noVideo: 70 }];
    expect(lerMapaEscrito('0:00 Intro\n0:25 - Verso 1\n(1:10) Refrão 2x')).toEqual(esperado);
    expect(lerMapaEscrito('Intro 0:00\nVerso 1 - 0:25\nRefrão 2x 1:10')).toEqual(esperado);
    expect(lerMapaEscrito('Intro, Refrão 2x')).toEqual([{ parte: 'Introdução', vezes: 1 }, { parte: 'Refrão', vezes: 2 }]);
  });

  it('não leva o momento para a parte repetida nem para outra gravação', () => {
    const antes = [{ parte: 'Refrão', vezes: 1, noVideo: 40, compassos: 8 }];
    expect(aproveitar(lerMapaEscrito('Refrão, Ponte, Refrão'), antes)).toEqual([antes[0], { parte: 'Ponte', vezes: 1 }, { parte: 'Refrão', vezes: 1, compassos: 8 }]);
    expect(aproveitar(lerMapaEscrito('0:50 Refrão'), antes)).toEqual([{ ...antes[0], noVideo: 50 }]);
    expect(semMomentos(antes)).toEqual([{ parte: 'Refrão', vezes: 1, compassos: 8 }]);
  });

  it('tira os momentos quando o vídeo da versão muda', () => {
    const mapa = [{ parte: 'Refrão', vezes: 1, noVideo: 40 }];
    const video = 'https://youtu.be/abcdefghijk';
    expect(mapaComLinks(mapa, [video], [video, 'https://open.spotify.com/track/1'])).toBe(mapa);
    expect(mapaComLinks(mapa, [video, 'https://youtu.be/zzzzzzzzzzz'], ['https://youtu.be/zzzzzzzzzzz'])).toEqual([{ parte: 'Refrão', vezes: 1 }]);
  });

  it('marca uma parte e tira das seguintes o tempo que ficou para trás', () => {
    const mapa = [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 1, noVideo: 20 }, { parte: 'Ponte', vezes: 1, noVideo: 90 }];
    expect(marcarNoMapa(mapa, 0, 30).map((p) => p.noVideo)).toEqual([30, undefined, 90]);
    expect(marcarNoMapa(mapa, 1, 9000)[1]!.noVideo).toBe(7200);
  });
});
