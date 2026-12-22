import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { sugerirLista, type Pedido } from './sugerir-lista';

const data = new Date('2026-08-16T22:00:00Z');
const ha = (dias: number) => new Date(data.getTime() - dias * 86_400_000).toISOString();
const musica = (id: string, dias: number | null, extra: Partial<Musica> = {}): Musica => ({
  id, titulo: id, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'teste', versoes: [], sugestao: null,
  uso: { ultimaVez: dias === null ? null : ha(dias), ultimoTom: null, proximaVez: null, vezesRecentes: dias === null ? 0 : 1 }, ...extra,
});
const pedido = (p: Partial<Pedido> = {}): Pedido => ({ data, quantas: 3, tema: null, jaTem: [], vez: 0, ...p });
const ids = (l: Musica[], p?: Partial<Pedido>) => sugerirLista(l, pedido(p)).map((e) => e.musica.id);
const sugestao = { minha: false, por: [{ nome: 'Ana Lima', recado: null }] } as Musica['sugestao'];

describe('sugestão de repertório', () => {
  it('não sugere a guardada nem a que a banda ainda aprende', () => {
    expect(ids([musica('a', 60), musica('b', 60, { situacao: 'guardada' }), musica('c', 60, { situacao: 'aprendendo' })])).toEqual(['a']);
  });

  it('prefere o que a banda pediu e o que não toca há tempo, e deixa a da semana passada por último', () => {
    const l = [musica('semana passada', 7), musica('antiga', 80), musica('nova', null), musica('pedida', 20, { sugestao })];
    expect(ids(l, { quantas: 1 })).toEqual(['pedida']);
    expect(ids(l, { quantas: 3 }).sort()).toEqual(['antiga', 'nova', 'pedida']);
    expect(ids(l, { quantas: 9 })).toHaveLength(4);
    expect(sugerirLista(l, pedido({ quantas: 9 })).map((e) => [e.musica.id, e.motivo])).toEqual(expect.arrayContaining([
      ['pedida', 'Sugerida por Ana'], ['antiga', 'Vai fazer 11 semanas sem tocar'], ['nova', 'Ainda não tocada nos cultos do app'],
      ['semana passada', 'Tocada há pouco tempo'],
    ]));
  });

  it('a marcada em outro culto perde a vez, mas a deste culto não', () => {
    const marcada = (id: string, proximaVez: string) => musica(id, 60, { uso: { ultimaVez: ha(60), ultimoTom: null, proximaVez, vezesRecentes: 1 } });
    expect(ids([marcada('outro', ha(-7)), marcada('este', data.toISOString()), musica('meio', 40)], { quantas: 2 }).sort()).toEqual(['este', 'meio']);
  });

  it('completa a lista sem repetir, e não sugere o catálogo público que a igreja não toca', () => {
    const l = [musica('a', 50), musica('b', 40), musica('publica', null, { camada: 'nosso' })];
    expect(ids(l, { jaTem: ['a'], quantas: 3 })).toEqual(['b']);
    expect(ids(l, { jaTem: ['a', 'x', 'y'], quantas: 3 })).toEqual([]);
  });

  it('respeita o tema e a época do ano', () => {
    const l = [musica('ceia', 5, { temas: ['ceia'] }), musica('natal', 200, { temas: ['natal'] }), musica('infantil', 90, { temas: ['infantil'] }), musica('livre', 50)];
    expect(ids(l, { tema: 'ceia' })).toEqual(['ceia']);
    expect(ids(l, { tema: 'infantil' })).toEqual(['infantil']);
    expect(ids(l).sort()).toEqual(['ceia', 'livre']);
    expect(ids(l, { data: new Date('2026-12-20T22:00:00Z'), quantas: 9 })).toContain('natal');
  });

  it('na semana da data a música da época vem na frente e diz por quê', () => {
    const quando = new Date('2026-12-20T22:00:00Z');
    const uso = { ultimaVez: '2026-09-20T22:00:00Z', ultimoTom: null, proximaVez: null, vezesRecentes: 5 };
    const l = [musica('livre', null, { uso }), musica('natal', null, { temas: ['natal'], uso: { ...uso, ultimaVez: '2026-11-29T22:00:00Z', vezesRecentes: 1 } })];
    expect(sugerirLista(l, pedido({ data: quando, quantas: 1 })).map((e) => [e.musica.id, e.motivo])).toEqual([['natal', 'Combina com o Natal']]);
    expect(ids(l, { data: new Date('2026-12-28T22:00:00Z'), quantas: 9 })).toEqual(['livre']);
  });

  it('abre com as animadas e termina com as calmas; outra vez muda a escolha, sempre do mesmo jeito', () => {
    expect(ids([musica('calma', 50, { bpm: 66, temas: ['adoracao'] }), musica('sem bpm', 50), musica('festa', 50, { bpm: 128, temas: ['celebracao'] })]))
      .toEqual(['festa', 'sem bpm', 'calma']);
    const muitas = Array.from({ length: 20 }, (_, n) => musica(`m${n}`, 50 + n));
    const vezes = [0, 1, 2, 3].map((vez) => ids(muitas, { vez }).join());
    expect(new Set(vezes).size).toBe(4);
    expect(ids(muitas, { vez: 2 }).join()).toBe(vezes[2]);
  });
});
