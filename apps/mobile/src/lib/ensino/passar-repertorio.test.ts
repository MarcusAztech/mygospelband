import { describe, expect, it } from 'vitest';
import { fraseDoPreparo, preparoDaPassada, resumoDaPassada, type MusicaPassada } from './passar-repertorio';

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

describe('preparo depois de passar o repertório', () => {
  const passou = (musicaId: string, nota: number | null, parou = false) => ({ musicaId, titulo: musicaId, nota, parou });
  const estava = (musicaId: string, estado: 'nao_comecei' | 'treinando' | 'pronta', rever = false) => ({ musicaId, estado, rever });
  it('firme até o fim vira pronta; o resto que tocou vira treinando; pulada não muda', () => {
    const atuais = [estava('a', 'nao_comecei'), estava('b', 'nao_comecei'), estava('c', 'nao_comecei'), estava('d', 'treinando')];
    expect(preparoDaPassada([passou('a', 95), passou('b', 70), passou('c', null), passou('d', 100, true)], atuais))
      .toEqual([{ musicaId: 'a', titulo: 'a', estado: 'pronta' }, { musicaId: 'b', titulo: 'b', estado: 'treinando' }]);
  });
  it('nunca rebaixa o que a pessoa marcou, mas renova a marca antiga', () => {
    expect(preparoDaPassada([passou('a', 40), passou('b', 95)], [estava('a', 'pronta'), estava('b', 'pronta')])).toEqual([]);
    expect(preparoDaPassada([passou('a', 95)], [estava('a', 'treinando', true)])).toMatchObject([{ estado: 'pronta' }]);
  });
  it('música repetida no culto vale pela pior vez, e a que não está no preparo fica de fora', () => {
    expect(preparoDaPassada([passou('a', 95), passou('a', 60)], [estava('a', 'nao_comecei')])).toMatchObject([{ musicaId: 'a', estado: 'treinando' }]);
    expect(preparoDaPassada([passou('x', 95)], [])).toEqual([]);
  });
  it('diz o que o botão vai marcar', () => {
    expect(fraseDoPreparo([{ musicaId: 'a', titulo: 'Um', estado: 'pronta' }, { musicaId: 'b', titulo: 'Dois', estado: 'pronta' }, { musicaId: 'c', titulo: 'Três', estado: 'treinando' }]))
      .toBe('Pronta: Um, Dois. Treinando: Três.');
  });
});
