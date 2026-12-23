import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { parecidas, type Vizinhas } from './parecidas';

const musica = (id: string, p: Partial<Musica> = {}) =>
  ({ id, titulo: id, camada: 'igreja', temas: [], versoes: [], bpm: null, tomOriginal: null, autores: [], ...p }) as unknown as Musica;
const v: Vizinhas = { antes: 'G', depois: null, naLista: [], canta: null, data: new Date('2026-12-22T12:00:00Z') };
const sai = musica('sai', { temas: ['adoracao'], bpm: 70, tomOriginal: 'G' });
const nomes = (lista: Musica[], p: Partial<Vizinhas> = {}, de = sai) => parecidas(de, lista, { ...v, ...p }).map((x) => x.musica.id);

describe('trocar por uma parecida', () => {
  it('prefere o mesmo momento e o andamento perto, e explica', () => {
    const r = parecidas(sai, [
      musica('rapida', { temas: ['adoracao'], bpm: 140 }), musica('igual', { temas: ['adoracao'], bpm: 72, tomOriginal: 'D' }),
      musica('lenta', { bpm: 68 }), musica('nada', { temas: ['celebracao'], bpm: 130 }),
    ], v);
    expect(r.map((x) => x.musica.id)).toEqual(['igual', 'lenta', 'rapida']);
    expect(r[0]!.motivo).toBe('Também é de Adoração, andamento parecido, tom combina com as vizinhas');
    expect(r[1]!.motivo).toBe('Andamento parecido');
  });

  it('deixa de fora a que já está na lista, a que a banda ainda aprende e a do catálogo que a igreja não usa', () => {
    const a = { temas: ['adoracao'] };
    expect(nomes([sai, musica('ja', a), musica('nova', { ...a, situacao: 'aprendendo' }), musica('fora', { ...a, camada: 'nosso' }), musica('ok', a)], { naLista: ['sai', 'ja'] })).toEqual(['ok']);
  });

  it('música de Natal só troca com música de Natal', () => {
    const natal = musica('n', { temas: ['adoracao', 'natal'] });
    expect(nomes([natal])).toEqual([]);
    expect(nomes([natal, musica('comum', { temas: ['adoracao'] })], {}, musica('x', { temas: ['natal', 'adoracao'] }))).toEqual(['n']);
  });

  it('tocada há pouco perde a vez, e quem canta continua se também canta a outra', () => {
    const ha = (dias: number) => ({ uso: { ultimaVez: new Date(v.data.getTime() - dias * 864e5).toISOString() } }) as unknown as Partial<Musica>;
    const r = parecidas(sai, [musica('a', { temas: ['adoracao'], ...ha(7) }), musica('b', { temas: ['adoracao'], ...ha(60), tons: [{ membroId: 'ana', tom: 'C' }] }),
      musica('c', { temas: ['adoracao'], ...ha(20), versoes: [{ id: 'v', nome: 'Ana', tom: 'G', daIgreja: true }] as Musica['versoes'] })], { ...v, canta: { id: 'ana', nome: 'Ana' } });
    expect(r.map((x) => [x.musica.id, x.fica])).toEqual([['b', true], ['c', true], ['a', false]]);
  });
});
