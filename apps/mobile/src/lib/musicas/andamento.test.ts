import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { andamentoDaMusica, opcoesDeAndamento } from './andamento';

const musica = (bpm: number | null, daVersao?: number | null): Musica => ({
  id: String(bpm), titulo: 'Teste', autores: [], camada: 'igreja', tomOriginal: null, bpm, temas: [], origemDeclarada: 'teste',
  versoes: daVersao === undefined ? [] : [{ id: 'v', nome: 'Nossa', interprete: null, tom: null, bpm: daVersao, compasso: null, duracaoSegundos: null, links: [], mapa: [], observacoes: null, principal: true, daIgreja: true }],
});

describe('andamento da música', () => {
  it('separa por batidas e dá preferência à versão da igreja', () => {
    expect([80, 81, 109, 110, null].map((b) => andamentoDaMusica(musica(b)))).toEqual(['lentas', 'medias', 'medias', 'animadas', null]);
    expect(andamentoDaMusica(musica(130, 72))).toBe('lentas');
    expect(andamentoDaMusica(musica(130, null))).toBe('animadas');
  });

  it('só oferece o filtro quando há o que separar', () => {
    expect(opcoesDeAndamento([musica(140), musica(60), musica(null)]).map((o) => o.rotulo)).toEqual(['Lentas', 'Animadas']);
    expect(opcoesDeAndamento([musica(60), musica(70), musica(null)])).toEqual([]);
  });
});
