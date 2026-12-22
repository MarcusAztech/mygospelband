import type { Culto, Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { cultosVazios, planejar, trocarNoPlano, type Regras } from './planejar-semanas';

const agora = new Date('2026-08-10T12:00:00Z');
const em = (dias: number) => new Date(agora.getTime() + dias * 864e5).toISOString();
const musica = (id: string, extra: Partial<Musica> = {}) => ({
  id, titulo: id, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'x', versoes: [], sugestao: null, uso: undefined, ...extra,
}) as Musica;
const culto = (id: string, dias: number, ids: string[] = [], tipo: Culto['tipo'] = 'culto') =>
  ({ id, tipo, data: em(dias), repertorio: ids.map((musicaId) => ({ musicaId })) }) as unknown as Culto;
const regras: Regras = { quantas: 2, momentos: [], semanasSemRepetir: 2, vez: 0 };
const nomes = (p: ReturnType<typeof planejar>) => p.map((x) => x.escolhidas.map((e) => e.musica.id).sort().join(''));

describe('planejar as próximas semanas', () => {
  it('só entram cultos que vêm, sem músicas, em até cinco semanas', () => {
    const l = [culto('longe', 40), culto('b', 13), culto('a', 6), culto('cheio', 7, ['A']), culto('ensaio', 5, [], 'ensaio'), culto('ontem', -1)];
    expect(cultosVazios(l, agora).map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('não repete em cultos próximos e volta a usar depois do prazo', () => {
    const p = planejar(['A', 'B', 'C', 'D'].map((i) => musica(i)), [culto('1', 6), culto('2', 13), culto('3', 20)], agora, regras);
    expect(nomes(p)).toEqual(['AB', 'CD', 'AB']);
  });

  it('respeita o que já está marcado, antes e depois, e prefere pôr menos a repetir', () => {
    const p = planejar([musica('A'), musica('B'), musica('C')], [culto('1', 6), culto('salvo', 13, ['A', 'B'])], agora, regras);
    expect(nomes(p)).toEqual(['C']);
  });

  it('atende o pedido da banda uma vez, no primeiro culto', () => {
    const pedida = musica('Z', { sugestao: { minha: false, por: [{ nome: 'Ana', recado: null }] } });
    const p = planejar([musica('A'), musica('B'), musica('C'), pedida], [culto('1', 6), culto('2', 20)], agora, { ...regras, quantas: 1 });
    expect(nomes(p)).toEqual(['Z', 'A']);
    expect(p[0]!.escolhidas[0]!.musica).toBe(pedida);
  });

  it('por momentos: uma música para cada um, em cada culto, e a troca fica no mesmo momento', () => {
    const musicas = [musica('A', { temas: ['adoracao'] }), musica('B', { temas: ['celebracao'] }), musica('C', { temas: ['adoracao'] }), musica('D', { temas: ['celebracao'] }), musica('E', { temas: ['adoracao'] })];
    const cultos = [culto('1', 6), culto('2', 13)];
    const r: Regras = { ...regras, momentos: ['celebracao', 'adoracao', 'ceia'] };
    const p = planejar(musicas, cultos, agora, r);
    expect(p.map((x) => x.escolhidas.map((e) => [e.momento, e.musica.id]))).toEqual([[['celebracao', 'B'], ['adoracao', 'A']], [['celebracao', 'D'], ['adoracao', 'C']]]);
    expect(p[0]!.faltou).toEqual(['ceia']);
    const q = trocarNoPlano(p, '1', 'A', [], musicas, cultos, r)!;
    expect(q[0]!.escolhidas.map((e) => [e.momento, e.musica.id])).toEqual([['celebracao', 'B'], ['adoracao', 'E']]);
    expect(trocarNoPlano(q, '1', 'B', [], musicas, cultos, r)).toBeNull();
  });

  it('troca uma música sem mexer nos outros cultos nem repetir a recusada', () => {
    const musicas = ['A', 'B', 'C', 'D', 'E'].map((i) => musica(i));
    const cultos = [culto('1', 6), culto('2', 13)];
    const p = planejar(musicas, cultos, agora, regras);
    const q = trocarNoPlano(p, '1', 'A', [], musicas, cultos, regras)!;
    expect(nomes(q)).toEqual(['BE', 'CD']);
    expect(trocarNoPlano(q, '1', 'E', ['A'], musicas, cultos, regras)).toBeNull();
  });
});
