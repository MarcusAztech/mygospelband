import type { Musica, VersaoMusica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { aoMudarQuemCanta, listaDaPessoa, musicasPorPessoa, tomDaPessoa, versaoDaPessoa } from './versao-de-quem-canta';

const v = (id: string, nome: string, tom: string | null, mais: Partial<VersaoMusica> = {}) => ({ id, nome, tom, principal: false, daIgreja: true, ...mais }) as VersaoMusica;
const versoes = [v('o', 'Original', 'G', { principal: true }), v('c', 'Caio', 'B'), v('m', 'Matheus Rocha', 'D'), v('y', 'Tom da Thayná', 'E')];
const musica = { versoes, tomOriginal: null, tons: [{ membroId: 'caio', tom: 'A' }] };
const [caio, ana, thayna] = [{ id: 'caio', nome: 'Caio Lima' }, { id: 'ana', nome: 'Ana' }, { id: 'tha', nome: 'Taina Souza' }];

describe('versão de quem canta', () => {
  it('acha pelo nome, mesmo escrito de outro jeito', () => {
    expect(['Caio Lima', 'Mateus Rocha', 'Mateus Lima', 'Mateus', 'Taina', 'Lima Caio', 'Ana'].map((n) => versaoDaPessoa(versoes, n)?.id ?? null)).toEqual(['c', 'm', null, null, 'y', null, null]);
    expect(versaoDaPessoa([v('p', 'Caio', 'C', { daIgreja: false }), v('t', 'Versão', 'C')], 'Caio')).toBeNull();
  });

  it('o tom em que a pessoa cantou vale mais que o da versão', () => {
    expect([caio, thayna, ana].map((c) => tomDaPessoa(musica, c))).toEqual(['A', 'E', undefined]);
  });

  it('troca a versão junto com quem canta e volta para a principal', () => {
    const original = { versaoId: 'o', tom: 'G' };
    const daThayna = aoMudarQuemCanta(original, musica, null, thayna);
    expect(daThayna).toEqual({ versaoId: 'y', tom: 'E' });
    expect(aoMudarQuemCanta(daThayna, musica, thayna, ana)).toEqual(original);
    expect(aoMudarQuemCanta(daThayna, musica, thayna, null)).toEqual(original);
    expect(aoMudarQuemCanta(daThayna, musica, thayna, caio)).toEqual({ versaoId: 'c', tom: 'A' });
  });

  it('não mexe na versão e no tom escolhidos quando a pessoa não tem a sua', () => {
    const escolhida = { versaoId: 'm', tom: 'Eb' };
    expect(aoMudarQuemCanta(escolhida, musica, null, ana)).toEqual(escolhida);
    expect(aoMudarQuemCanta(escolhida, undefined, null, caio)).toEqual(escolhida);
  });

  it('junta o que cada um canta, sem as guardadas e sem quem não canta nenhuma', () => {
    const m = (titulo: string, mais: Partial<Musica>) => ({ id: titulo, titulo, versoes: [], tomOriginal: null, ...mais }) as unknown as Musica;
    const por = musicasPorPessoa([caio, ana, thayna], [
      m('Zelo', { versoes }), m('Aurora', { tons: [{ membroId: 'tha', tom: 'F' }] }), m('Antiga', { versoes, situacao: 'guardada' }),
    ]);
    expect(por.map((p) => [p.cantor.id, p.musicas.map((x) => [x.musica.titulo, x.tom, x.versao?.id ?? null])])).toEqual([
      ['tha', [['Aurora', 'F', null], ['Zelo', 'E', 'y']]], ['caio', [['Zelo', 'B', 'c']]],
    ]);
    expect(listaDaPessoa(por[0]!)).toBe('*Taina Souza*: músicas e tons\nAurora: F\nZelo: E');
  });
});
