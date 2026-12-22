import type { Musica, VersaoMusica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { completarPelaLista } from './completar-pela-lista';
import { lerListaColada } from './lista-colada';

const versao = (extra: Partial<VersaoMusica> = {}): VersaoMusica => ({
  id: 'v', nome: 'Ao vivo', interprete: 'Banda Tal', tom: null, bpm: null, compasso: null, duracaoSegundos: null, links: [], mapa: [], observacoes: 'Só voz', principal: true, daIgreja: true, ...extra,
});
const musica = (titulo: string, versoes: VersaoMusica[] = [], extra: Partial<Musica> = {}): Musica => ({
  id: titulo, titulo, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'teste', versoes, ...extra,
});
const rodar = (texto: string, musicas: Musica[]) => completarPelaLista(lerListaColada(texto), musicas);

describe('completar pela lista colada', () => {
  it('preenche só o que falta e guarda o resto da versão', () => {
    const [c] = rodar('Uma - Banda Tal - G - 72 BPM https://youtu.be/abcdefghijk', [musica('Uma', [versao({ bpm: 80 })])]);
    expect(c!.oQue).toEqual(['tom G', 'link']);
    expect(c!.versao).toMatchObject({ id: 'v', corpo: { nome: 'Ao vivo', tom: 'G', bpm: 80, links: ['https://youtu.be/abcdefghijk'], observacoes: 'Só voz', principal: true } });
  });

  it('só o link também completa, e quem não tem versão ganha uma', () => {
    const [a, b] = rodar('Uma https://youtu.be/abcdefghijk\nDuas - Banda - F', [musica('Uma', [versao({ tom: 'D' })]), musica('Duas')]);
    expect([a!.oQue, a!.versao.corpo.tom, a!.versao.id]).toEqual([['link'], 'D', 'v']);
    expect(b!.oQue).toEqual(['quem canta', 'tom F']);
    expect(b!.versao).not.toHaveProperty('id');
  });

  it('não mexe em outra gravação, em link do mesmo site, em nome duplicado nem no catálogo', () => {
    const cheia = versao({ tom: 'D', links: [{ servico: 'youtube', url: 'https://youtu.be/bbbbbbbbbbb' }] });
    expect(rodar('Uma - Outra Banda - G', [musica('Uma', [versao()])])).toEqual([null]);
    expect(rodar('Uma - G https://youtu.be/abcdefghijk', [musica('Uma', [cheia])])).toEqual([null]);
    expect(rodar('Uma - G', [musica('Uma', [versao()]), musica('Uma', [], { id: 'x' })])).toEqual([null]);
    expect(rodar('Uma - Banda - G', [musica('Uma', [], { camada: 'nosso' })])).toEqual([null]);
    expect(rodar('Uma - Banda Tal - G\numa - Banda Tal - A', [musica('Uma', [versao()])]).map((c) => c?.oQue)).toEqual([['tom G'], undefined]);
  });
});
