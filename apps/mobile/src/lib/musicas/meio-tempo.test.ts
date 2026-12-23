import type { Musica, VersaoMusica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { comMetade, versoesRapidas } from './meio-tempo';

const versao = (id: string, bpm: number | null, mais: Partial<VersaoMusica> = {}): VersaoMusica => ({
  id, nome: id, interprete: null, tom: 'G', bpm, compasso: '4/4', duracaoSegundos: 300, links: [], mapa: [], observacoes: 'Entra baixo', principal: false, daIgreja: true, ...mais,
});
const musica = (titulo: string, versoes: VersaoMusica[], mais: Partial<Musica> = {}): Musica => ({
  id: titulo, titulo, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'teste', versoes, ...mais,
});

describe('BPM em dobro', () => {
  it('mostra só as versões rápidas da igreja, por nome e com a principal na frente', () => {
    const achadas = versoesRapidas([
      musica('Zelo', [versao('z', 120)]),
      musica('Aurora', [versao('ao vivo', 144), versao('nossa', 133, { principal: true }), versao('lenta', 72), versao('sem', null)]),
      musica('Pública', [versao('p', 140, { daIgreja: false })]),
      musica('Antiga', [versao('a', 140)], { situacao: 'guardada' }),
    ]);
    expect(achadas.map((r) => [r.versao.id, r.bpm, r.metade])).toEqual([['nossa', 133, 67], ['ao vivo', 144, 72], ['z', 120, 60]]);
  });

  it('troca só o BPM', () => {
    const [r] = versoesRapidas([musica('Aurora', [versao('nossa', 144, { principal: true, mapa: [{ parte: 'refrao', vezes: 2, compassos: 8 }] as VersaoMusica['mapa'] })])]);
    expect(comMetade(r!)).toMatchObject({ nome: 'nossa', bpm: 72, tom: 'G', compasso: '4/4', duracaoSegundos: 300, observacoes: 'Entra baixo', principal: true, mapa: [{ parte: 'refrao', vezes: 2, compassos: 8 }] });
  });
});
