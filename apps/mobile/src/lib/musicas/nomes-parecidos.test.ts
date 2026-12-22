import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { chaveDoNome, parecidasCom, quaseIguais, semelhanca } from './nomes-parecidos';

const m = (titulo: string, camada: Musica['camada'] = 'igreja'): Musica => ({
  id: titulo, titulo, autores: [], camada, tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'teste', versoes: [],
});
const nomes = (l: Musica[]) => l.map((x) => x.titulo);

describe('nomes parecidos', () => {
  it('tira o que não faz parte do nome', () => {
    expect(chaveDoNome('Canção Nova! (Ao Vivo) [Estúdio]')).toBe('cancao nova');
    expect(chaveDoNome('(Santo)')).toBe('santo');
  });

  it('número diferente é outra música', () => {
    expect(semelhanca('salmo 23', 'salmo 24')).toBe(0);
    expect(semelhanca('salmo 23', 'salmos 23')).toBeGreaterThan(0.8);
  });

  it('acha ao cadastrar, com a igual primeiro, e espera ter o que comparar', () => {
    const lista = [m('Porto Segura'), m('Porto Seguro (Ao Vivo)'), m('Rio Calmo'), m('Porto Seguro de Paz')];
    expect(nomes(parecidasCom('porto seguro', lista))).toEqual(['Porto Seguro (Ao Vivo)', 'Porto Segura', 'Porto Seguro de Paz']);
    expect(parecidasCom('Po', lista)).toEqual([]);
    expect(parecidasCom('', lista)).toEqual([]);
  });

  it('forma pares quase iguais, sem os de nome igual, curto ou só do catálogo público', () => {
    const lista = [m('Porto Seguro'), m('Porto Segura'), m('porto seguro!'), m('Santo'), m('Canto'), m('Rio Calmo Azul', 'nosso'), m('Rio Calmo Azuis', 'comunidade'), m('Salmo Cantado 23'), m('Salmo Cantado 24')];
    expect(quaseIguais(lista).map(nomes)).toEqual([['Porto Seguro', 'Porto Segura'], ['Porto Segura', 'porto seguro!']]);
  });
});
