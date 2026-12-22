import { describe, expect, it } from 'vitest';
import { resumoDaPassada, type MusicaPassada } from './passar-repertorio';

const m = (titulo: string, nota: number | null, parou = false): MusicaPassada => ({ musicaId: titulo, titulo, nota, parou });

describe('resumo de passar o repertório', () => {
  it('a média conta só as músicas passadas até o fim', () => {
    expect(resumoDaPassada([m('A', 90), m('B', 70), m('C', null), m('D', 20, true)]).media).toBe(80);
  });
  it('aponta a mais fraca para treinar', () => {
    const r = resumoDaPassada([m('A', 95), m('B', 60), m('C', 72)]);
    expect(r.treinar?.titulo).toBe('B');
    expect(r.frase).toBe('A que mais precisa de você é “B”. Treine essa e passe tudo de novo.');
  });
  it('a que parou no meio vem antes da mais fraca, e a pulada só depois', () => {
    expect(resumoDaPassada([m('A', 60), m('B', 99, true), m('C', null)])).toMatchObject({ treinar: { titulo: 'B' }, frase: 'Você parou no meio de “B”. Comece por ela.' });
    expect(resumoDaPassada([m('A', 95), m('C', null)])).toMatchObject({ treinar: { titulo: 'C' }, frase: 'O que você passou está firme. Falta “C”.' });
    expect(resumoDaPassada([m('A', 95), m('C', null), m('D', null)]).frase).toBe('O que você passou está firme. Faltam 2 músicas.');
  });
  it('tudo firme não manda treinar nada', () => {
    expect(resumoDaPassada([m('A', 95), m('B', 90)])).toEqual({ media: 93, treinar: null, frase: 'Repertório na mão, do começo ao fim. Pode ir para o culto.' });
  });
  it('sem nenhuma até o fim, não inventa nota', () => {
    expect(resumoDaPassada([m('A', null), m('B', null)])).toMatchObject({ media: null, treinar: { titulo: 'A' }, frase: 'Você pulou todas. Comece por “A”.' });
  });
});
