import type { Batida } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { batidaNosAcordes } from './batida-nos-acordes';
import { agoraEDepois, exercicioDaBatida, sonsDoCompassoDaBatida, suaVez } from './batidas';

const simples: Batida = { id: 'x', nome: 'Simples', quando: '', instrumentos: ['violao'], compasso: '4/4', bpmDe: 60, bpmAte: 120, tempos: 4, golpes: [0, 2].map((tempo) => ({ tempo, sentido: 'baixo' })) };
const deDois: Batida = { ...simples, tempos: 8, golpes: [0, 2, 4, 5, 6, 7].map((tempo) => ({ tempo, sentido: 'baixo' })) };
const notas = (b: Batida, quem: 'violao' | 'guitarra' | 'baixo', n: number) => sonsDoCompassoDaBatida(b, quem, 60, n, 'exemplo').flatMap((s) => ('nota' in s ? [s.nota] : []));

describe('a batida nos acordes da pessoa', () => {
  it('cada compasso escrito toca o seu acorde, e a volta recomeça', () => {
    const { batida } = batidaNosAcordes(simples, ['Em', 'C'], 'violao');
    expect(batida!.tempos).toBe(8);
    expect(batida!.acordes!.map((a) => [a.tempo, a.nome])).toEqual([[0, 'Em'], [4, 'C']]);
    expect(notas(batida!, 'violao', 0).slice(0, 6)).toEqual([40, 47, 52, 55, 59, 64]);
    expect(notas(batida!, 'violao', 1)).not.toContain(47);
    expect(notas(batida!, 'violao', 2)).toEqual(notas(batida!, 'violao', 0));
  });

  it('dois acordes dividem o compasso, e o golpe do meio já é do segundo', () => {
    const { batida } = batidaNosAcordes(simples, ['G_D'], 'violao');
    expect(batida!.acordes!.map((a) => a.tempo)).toEqual([0, 2]);
  });

  it('desenho de dois compassos com três acordes: só repete quando os dois fecham juntos', () => {
    const { batida } = batidaNosAcordes(deDois, ['G', 'D', 'C'], 'violao');
    expect(batida!.tempos).toBe(24);
    expect(batida!.acordes).toHaveLength(6);
    expect(batida!.golpes).toHaveLength(18);
  });

  it('no contrabaixo soa uma nota, a fundamental, e na guitarra o power chord', () => {
    const baixo = batidaNosAcordes(simples, ['Em', 'C'], 'baixo').batida!;
    expect(baixo.acordes!.map((a) => a.nome)).toEqual(['Mi', 'Dó']);
    expect(new Set(notas(baixo, 'baixo', 1)).size).toBe(1);
    expect(new Set(notas(batidaNosAcordes(simples, ['Em'], 'guitarra').batida!, 'guitarra', 0).map((n) => n % 12))).toEqual(new Set([4, 11]));
  });

  it('com acordes, cada um toca a volta inteira na sua vez', () => {
    const { batida } = batidaNosAcordes(simples, ['G', 'D', 'Em', 'C'], 'violao');
    expect([0, 3, 4, 7, 8].map((n) => suaVez(batida!, 'revezar', n))).toEqual([false, false, true, true, false]);
  });

  it('sem nenhum acorde não há batida', () => {
    expect(batidaNosAcordes(simples, [], 'violao').batida).toBeNull();
  });
});

describe('no exercício com nota', () => {
  it('os acordes acompanham a batida até o fim, também quando ela repete para dar quatro compassos', () => {
    const ex = exercicioDaBatida(batidaNosAcordes(simples, ['Em', 'C'], 'violao').batida!, 80);
    expect(ex).toMatchObject({ tipo: 'batida', tempos: 16 });
    expect(ex.tipo === 'batida' && ex.acordes?.map((a) => [a.tempo, a.nome])).toEqual([[0, 'Em'], [4, 'C'], [8, 'Em'], [12, 'C']]);
    expect('acordes' in exercicioDaBatida(simples, 80)).toBe(false);
  });
  it('diz o acorde de agora e o próximo que muda; no último não há próximo', () => {
    const acordes = ['Em', 'C', 'C', 'D'].map((nome, i) => ({ tempo: i * 4, nome }));
    const dizer = (t: number) => { const { atual, proximo } = agoraEDepois(acordes, t); return [atual.nome, proximo?.nome]; };
    expect([-1, 0, 4, 9, 12].map(dizer)).toEqual([['Em', 'C'], ['Em', 'C'], ['C', 'D'], ['C', 'D'], ['D', undefined]]);
  });
});
