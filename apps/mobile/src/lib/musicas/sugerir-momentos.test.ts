import { TEMAS, type Musica, type Tema } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { lerMomentos, sugerirPelosMomentos } from './sugerir-momentos';

const data = new Date('2026-08-16T22:00:00Z');
const musica = (id: string, temas: Tema[], dias = 60): Musica => ({
  id, titulo: id, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas, origemDeclarada: 'teste', versoes: [], sugestao: null,
  uso: { ultimaVez: new Date(data.getTime() - dias * 864e5).toISOString(), ultimoTom: null, proximaVez: null, vezesRecentes: 1 },
});
const montar = (l: Musica[], momentos: Tema[], extra: { jaTem?: string[]; data?: Date } = {}) =>
  sugerirPelosMomentos(l, { data, jaTem: [], vez: 0, momentos, ...extra }).map((x) => [x.momento, x.escolhida?.musica.id ?? null]);

describe('sugestão pelos momentos do culto', () => {
  it('põe uma música em cada momento, na ordem pedida e sem repetir', () => {
    const l = [musica('festa', ['celebracao'], 90), musica('alegria', ['celebracao'], 50), musica('santo', ['adoracao'])];
    expect(montar(l, ['celebracao', 'adoracao', 'celebracao'])).toEqual([['celebracao', 'festa'], ['adoracao', 'santo'], ['celebracao', 'alegria']]);
  });
  it('não gasta em outro momento a única música que um deles tem', () => {
    const l = [musica('dupla', ['adoracao', 'oferta'], 90), musica('santo', ['adoracao'], 30)];
    expect(montar(l, ['adoracao', 'oferta'])).toEqual([['adoracao', 'santo'], ['oferta', 'dupla']]);
  });
  it('avisa o momento sem música', () => {
    expect(montar([musica('santo', ['adoracao'])], ['adoracao', 'ceia', 'adoracao'])).toEqual([['adoracao', 'santo'], ['ceia', null], ['adoracao', null]]);
  });
  it('a música que a pessoa já pôs ocupa o momento dela', () => {
    const l = [musica('santo', ['adoracao']), musica('festa', ['celebracao'])];
    expect(montar(l, ['celebracao', 'adoracao'], { jaTem: ['santo'] })).toEqual([['celebracao', 'festa']]);
  });
  it('música de Natal só entra no Natal ou no momento Natal', () => {
    const l = [musica('noite', ['natal', 'celebracao'])];
    expect(montar(l, ['celebracao'])).toEqual([['celebracao', null]]);
    expect(montar(l, ['natal'])).toEqual([['natal', 'noite']]);
    expect(montar(l, ['celebracao'], { data: new Date('2026-12-20T22:00:00Z') })).toEqual([['celebracao', 'noite']]);
  });
  it('lê os momentos guardados e ignora o que não conhece', () => {
    expect(lerMomentos('celebracao,nada,adoracao', TEMAS)).toEqual(['celebracao', 'adoracao']);
    expect(lerMomentos(null, TEMAS)).toEqual([]);
  });
});
