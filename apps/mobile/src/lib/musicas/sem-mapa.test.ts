import type { Letra, Musica, VersaoMusica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { comMapa, faltaMapa, mapasProntos } from './sem-mapa';

const v = (id: string, mais: Partial<VersaoMusica> = {}): VersaoMusica => ({ id, nome: id, interprete: null, tom: 'G', bpm: 72, compasso: null, duracaoSegundos: null, links: [], mapa: [], observacoes: 'Leve', principal: true, daIgreja: true, ...mais });
const m = (titulo: string, versoes: VersaoMusica[], situacao: Musica['situacao'] = null) => ({ id: titulo, titulo, versoes, situacao }) as unknown as Musica;
const letra = (versaoId: string, conteudo: string | null) => ({ versaoId, conteudo }) as Letra;
const CIFRA = '[Intro]\nG\n\n[Verso]\nG\nlinha\n\n[Refrão]\nC\noutra\n\n[Refrão]\n\n[Dança]\nD';

it('acha só as versões da igreja sem mapa e com partes escritas', () => {
  const lista = [m('Zelo', [v('z')]), m('Alto', [v('a'), v('a2', { mapa: [{ parte: 'Verso', vezes: 1 }] })]), m('Guardada', [v('g')], 'guardada'), m('Pública', [v('p', { daIgreja: false })]), m('Uma parte', [v('u')]), m('Sem letra', [v('s')])];
  const prontos = mapasProntos(lista, [letra('z', CIFRA), letra('a', CIFRA), letra('a2', CIFRA), letra('g', CIFRA), letra('p', CIFRA), letra('u', '[Refrão]\nx'), letra('s', null)]);
  expect(prontos.map((r) => r.versao.id)).toEqual(['a', 'z']);
  expect(prontos[0]).toMatchObject({ fora: ['Dança'], mapa: [{ parte: 'Introdução', vezes: 1 }, { parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 2 }] });
  expect(comMapa(prontos[0]!)).toMatchObject({ nome: 'a', tom: 'G', bpm: 72, observacoes: 'Leve', principal: true, mapa: prontos[0]!.mapa });
  expect(faltaMapa(lista)).toBe(true);
  expect(faltaMapa([lista[2]!, lista[3]!])).toBe(false);
});
