import type { ItemRepertorio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { lembrarVisto, lerVistos, oQueMudou, retratar, vistoDoCulto, type Vistos } from './mudancas';

const id = (n: number) => `01900000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const versao = (n: number, nome: string, tom: string | null = null) => ({ id: id(n), nome, interprete: null, tom, bpm: null, compasso: null, duracaoSegundos: null, links: [], mapa: [], observacoes: null });
const item = (n: number, titulo: string, tom: string | null, mais: Partial<ItemRepertorio> = {}): ItemRepertorio => ({ musicaId: id(n), titulo, tom, ordem: n, versao: null, ...mais });

describe('o que mudou no repertório', () => {
  const antes = [item(1, 'Primeira', 'G'), item(2, 'Segunda', 'D'), item(3, 'Terceira', 'A')];

  it('não diz nada quando está igual', () => {
    expect(oQueMudou(retratar(antes), [...antes].reverse())).toEqual([]);
  });

  it('conta tom, versão, quem canta e recado', () => {
    const agora = [item(1, 'Primeira', 'A'), item(2, 'Segunda', 'D', { versao: versao(20, 'Ao vivo') }), item(3, 'Terceira', 'A', { canta: { id: id(30), nome: 'Ana' }, recado: 'só voz' })];
    expect(oQueMudou(retratar(antes), agora)).toEqual([
      'Primeira: o tom era G e agora é A', 'Segunda: a versão agora é Ao vivo', 'Terceira: agora quem canta é Ana', 'Terceira: recado novo, "só voz"',
    ]);
    expect(oQueMudou(retratar(agora), antes)).toEqual([
      'Primeira: o tom era A e agora é G', 'Segunda: ficou sem versão indicada', 'Terceira: ficou sem ninguém para cantar', 'Terceira: o recado saiu',
    ]);
  });

  it('usa o tom da versão quando o repertório não diz outro', () => {
    expect(oQueMudou(retratar([item(1, 'Primeira', null, { versao: versao(9, 'X', 'E') })]), [item(1, 'Primeira', 'E', { versao: versao(9, 'X', 'E') })])).toEqual([]);
  });

  it('conta o arranjo do encontro, e aceita o que foi guardado antes de ele existir', () => {
    const agora = [item(1, 'Primeira', 'G', { arranjo: [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 3 }] })];
    expect(retratar(antes)[0]).toHaveLength(6);
    expect(oQueMudou(retratar(antes.slice(0, 1)), agora)).toEqual(['Primeira: o arranjo agora é Verso · Refrão 3x']);
    expect(oQueMudou(retratar(agora), agora)).toEqual([]);
    expect(oQueMudou(retratar(agora), antes.slice(0, 1))).toEqual(['Primeira: voltou o arranjo de sempre']);
  });

  it('conta quem entrou e quem saiu sem dizer que a ordem mudou', () => {
    const agora = [item(4, 'Quarta', 'C', { ordem: 0 }), antes[0]!, antes[2]!];
    expect(oQueMudou(retratar(antes), agora)).toEqual(['Entrou: Quarta, em C', 'Saiu: Segunda']);
  });

  it('percebe a troca de ordem', () => {
    expect(oQueMudou(retratar(antes), [{ ...antes[0]!, ordem: 9 }, antes[1]!, antes[2]!])).toEqual(['A ordem das músicas mudou']);
  });

  it('entende a mesma música duas vezes', () => {
    const duas = [item(1, 'Primeira', 'G'), item(1, 'Primeira', 'A', { ordem: 2 })];
    expect(oQueMudou(retratar(duas), duas)).toEqual([]);
    expect(oQueMudou(retratar(duas), [duas[0]!])).toEqual(['Saiu: Primeira']);
  });
});

describe('cultos vistos no aparelho', () => {
  it('ignora o que não reconhece', () => {
    expect(lerVistos(null)).toEqual([]);
    expect(lerVistos('{')).toEqual([]);
    expect(lerVistos('[["a",[["x"]]],["b",[]]]')).toEqual([['b', []]]);
  });

  it('acha o culto depois de guardar e ler de novo', () => {
    const r = retratar([item(1, 'Canção', 'G')]);
    const v = lerVistos(JSON.stringify(lembrarVisto(lembrarVisto([], id(7), []), id(7), r)));
    expect(v).toHaveLength(1);
    expect(vistoDoCulto(v, id(7))).toEqual(r);
    expect(vistoDoCulto(v, id(8))).toBeNull();
  });

  it('solta os mais antigos para caber no cofre do celular', () => {
    const r = retratar(Array.from({ length: 8 }, (_, i) => item(i, 'Canção com acentuação ção ção ção', 'G#m')));
    let v: Vistos = [];
    for (let n = 1; n <= 9; n++) v = lembrarVisto(v, id(n), r);
    expect(Buffer.byteLength(JSON.stringify(v))).toBeLessThanOrEqual(2000);
    expect(vistoDoCulto(v, id(9))).toEqual(r);
    expect(vistoDoCulto(v, id(1))).toBeNull();
  });
});
