import { expect, it } from 'vitest';
import { mapaDaCifra, mapaEscrito } from './mapa-da-cifra';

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
