import { describe, expect, it } from 'vitest';
import { aproveitar, lerMapaEscrito, mapaDaCifra, mapaEscrito } from './mapa-da-cifra';

const partes = (...nomes: string[]) => nomes.map((n) => `[${n}]\n[G]la`).join('\n\n');

it('monta o mapa na ordem, com as repetições', () => {
  const { mapa, fora } = mapaDaCifra(partes('Intro', 'Verso 1', 'Pré-Refrão', 'REFRÃO (2x)', 'Verso 2', 'Refrão', 'Refrão', 'Ponte x3', 'Final:'));
  expect(mapaEscrito(mapa)).toBe('Introdução · Verso 1 · Pré-refrão · Refrão 2x · Verso 2 · Refrão 2x · Ponte 3x · Final');
  expect(fora).toEqual([]);
});

it('entende nomes em inglês e guarda o que a pessoa escreveu de diferente', () => {
  expect(mapaEscrito(mapaDaCifra(partes('Verse 1', 'Chorus', 'Bridge', 'Primeira Parte', 'Refrão final', 'Solo')).mapa))
    .toBe('Verso 1 · Refrão · Ponte · Primeira Parte · Refrão final · Instrumental');
});

it('deixa de fora o que não é parte e não inventa mapa', () => {
  expect(mapaDaCifra(partes('Tablatura', 'Verso', 'Tablatura', 'só voz e violão'))).toEqual({ mapa: [{ parte: 'Verso', vezes: 1 }], fora: ['Tablatura', 'só voz e violão'] });
  expect(mapaDaCifra('[G]Sem parte nenhuma').mapa).toEqual([]);
});

describe('mapa escrito de uma vez', () => {
  const curto = (t: string) => lerMapaEscrito(t).map((p) => `${p.parte} ${p.vezes}${p.observacao ? ` [${p.observacao}]` : ''}`);

  it('lê os jeitos comuns de escrever', () => {
    expect(curto('intro, verso 1, 2x refrão, Ponte (só voz, bem baixo), coro 3x, final')).toEqual(
      ['Introdução 1', 'Verso 1 1', 'Refrão 2', 'Ponte 1 [só voz, bem baixo]', 'Refrão 3', 'Final 1']);
    expect(curto('1. Intro\n2. Verso\n3. Refrão (2x)')).toEqual(['Introdução 1', 'Verso 1', 'Refrão 2']);
    expect(curto('Intro - Verso → Pré-refrão > Refrão x2')).toEqual(['Introdução 1', 'Verso 1', 'Pré-refrão 1', 'Refrão 2']);
  });

  it('guarda o nome que não conhece e ignora o vazio', () => {
    expect(curto('Subida do tom 2x, , \n Espontâneo')).toEqual(['Subida do tom 2', 'Espontâneo 1']);
    expect(lerMapaEscrito('  ')).toEqual([]);
    expect(lerMapaEscrito(Array(60).fill('Verso').join(','))).toHaveLength(40);
  });

  it('aproveita os detalhes das partes de mesmo nome', () => {
    const antes = [{ parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 1, compassos: 16, observacao: 'cresce' }, { parte: 'Verso', vezes: 1, compassos: 4 }];
    expect(aproveitar(lerMapaEscrito('Verso, Refrão 2x, Verso, Verso, Ponte'), antes)).toEqual([
      { parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 2, compassos: 16, observacao: 'cresce' },
      { parte: 'Verso', vezes: 1, compassos: 4 }, { parte: 'Verso', vezes: 1, compassos: 4 }, { parte: 'Ponte', vezes: 1 },
    ]);
  });
});
