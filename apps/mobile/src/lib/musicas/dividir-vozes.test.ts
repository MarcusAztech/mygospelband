import type { ItemEscala, Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { FUNCAO_DO_INSTRUMENTO } from '../ministerio/cores';
import { dividirVozes, vozesDaEscala } from './dividir-vozes';

const [ana, bia] = [{ id: 'a', nome: 'Ana' }, { id: 'b', nome: 'Bia' }];
const itens = (...donos: (string | null)[]) => donos.map((cantaId, n) => ({ musicaId: `m${n + 1}`, cantaId, tom: 'G' }));
const tons = (t: Record<string, Record<string, string>>) => new Map(Object.entries(t).map(([id, quem]) =>
  [id, { tons: Object.entries(quem).map(([membroId, tom]) => ({ membroId, tom })) } as Pick<Musica, 'tons'>]));
const donos = (l: { cantaId: string | null }[]) => l.map((i) => i.cantaId).join('');

describe('dividir as músicas entre quem canta', () => {
  it('reveza e divide por igual', () => {
    expect(donos(dividirVozes(itens(null, null, null, null), new Map(), [ana, bia]))).toBe('abab');
  });
  it('quem já cantou fica com a música e o tom, sem passar da sua parte', () => {
    const l = dividirVozes(itens(null, null, null, null), tons({ m1: { b: 'E' }, m2: { b: 'D' }, m3: { b: 'A' } }), [ana, bia]);
    expect(donos(l)).toBe('bbaa');
    expect(l.map((i) => i.tom)).toEqual(['E', 'D', 'G', 'G']);
  });
  it('não mexe no que já tem dono e conta essas na divisão', () => {
    expect(donos(dividirVozes(itens('a', null, 'a', null), new Map(), [ana, bia]))).toBe('abab');
  });
  it('sem ninguém para cantar, devolve a mesma lista', () => {
    const l = itens(null);
    expect(dividirVozes(l, new Map(), [])).toBe(l);
  });
  it('acha as vozes da escala sem quem recusou, convidado, aprendiz ou repetido', () => {
    const e = (membroId: string | null, nome: string, funcao: string, extra = {}) => ({ membroId, nome, funcao, confirmacao: 'pendente', aprendiz: false, ...extra }) as ItemEscala;
    const voz = FUNCAO_DO_INSTRUMENTO.voz;
    expect(vozesDaEscala([e('a', 'Ana Lima', voz), e('a', 'Ana Lima', 'Ministra'), e('b', 'Bia', 'Ministra'), e('c', 'Caio', voz, { confirmacao: 'recusado' }),
      e(null, 'Duda', voz), e('e', 'Eva', voz, { aprendiz: true }), e('f', 'Fred', FUNCAO_DO_INSTRUMENTO.bateria)])).toEqual([ana, bia]);
  });
});
