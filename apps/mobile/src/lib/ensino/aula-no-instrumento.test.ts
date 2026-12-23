import { describe, expect, it } from 'vitest';
import type { Exercicio } from '@mgb/contratos';
import { momentosDe, paraTocar, quadrosDaAula } from './aula-no-instrumento';

const VIOLAO = [40, 45, 50, 55, 59, 64];
const notas = (...n: number[]): Exercicio => ({ id: `n${n}`, tipo: 'notas', instrucao: '', notas: n });
const cantar = (referencia?: 'nenhuma'): Exercicio => ({ id: 'c', tipo: 'cantar', instrucao: '', notas: [60, 62], toleranciaCents: 40, segundosPorNota: 1, referencia });
const levada = (tempos: number, ...golpes: [number, 'bumbo' | 'caixa'][]): Exercicio => ({ id: 'l', tipo: 'levada', instrucao: '', bpm: 60, tempos, golpes: golpes.map(([tempo, peca]) => ({ tempo, peca })) });
const rotulos = (ex: Exercicio[]) => quadrosDaAula(ex).map((q) => q.rotulo);

describe('quadrosDaAula', () => {
  it('mostra as teclas do exercício e toca uma de cada vez', () => {
    const [q] = quadrosDaAula([notas(60, 62, 60)]);
    expect(q!.desenho).toEqual({ tipo: 'teclas', notas: [60, 62] });
    expect(q!.sons.map((s) => ('nota' in s ? s.nota : null))).toEqual([60, 62, 60]);
    expect(q!.sons[1]!.em).toBeGreaterThan(q!.sons[0]!.em);
  });
  it('não repete o que outro quadro já mostra inteiro', () => {
    expect(rotulos([notas(60), notas(60, 62, 64), notas(64, 60)])).toEqual(['As notas']);
  });
  it('numera quando há dois quadros diferentes do mesmo tipo', () => {
    expect(rotulos([notas(60, 62), notas(67, 69)])).toEqual(['As notas', 'As notas 2']);
  });
  it('cada acorde da progressão aparece uma vez, com o nome, e as notas soam juntas', () => {
    const c = { nome: 'C', notas: [60, 64, 67] }, g = { nome: 'G', notas: [55, 59, 62] };
    const quadros = quadrosDaAula([{ id: 'p', tipo: 'progressao', instrucao: '', acordes: [c, g, c] }]);
    expect(quadros.map((q) => q.rotulo)).toEqual(['C', 'G']);
    expect(new Set(quadros[0]!.sons.map((s) => s.em)).size).toBe(1);
  });
  it('acorde do violão vira forma no braço, com as cordas que não se tocam', () => {
    const casas = [null, 3, 2, 0, 1, 0];
    const [q] = quadrosDaAula([{ id: 'v', tipo: 'cifras', instrucao: '', afinacao: VIOLAO, acordes: [{ nome: 'C', casas }] }]);
    expect(q!.desenho).toEqual({ tipo: 'forma', casas });
    expect(q!.sons).toHaveLength(5);
  });
  it('afinar mostra as cordas soltas, da mais grossa para a mais fina', () => {
    const [q] = quadrosDaAula([{ id: 'a', tipo: 'afinar', instrucao: '', afinacao: VIOLAO, toleranciaCents: 10 }]);
    expect(q!.rotulo).toBe('As cordas soltas');
    expect(q!.desenho).toMatchObject({ tipo: 'braco', posicoes: [6, 5, 4, 3, 2, 1].map((corda) => ({ corda, casa: 0 })) });
    expect(q!.sons.map((s) => ('nota' in s ? s.nota : null))).toEqual(VIOLAO);
  });
  it('levada com um compasso diferente no fim mostra os dois, e cada um toca só o seu', () => {
    const quadros = quadrosDaAula([levada(12, [0, 'bumbo'], [4, 'bumbo'], [8, 'caixa'], [9, 'caixa'])]);
    expect(quadros.map((q) => q.rotulo)).toEqual(['A levada', 'A levada, compasso 3']);
    expect(quadros[1]!.desenho).toMatchObject({ tipo: 'grade', compasso: 2 });
    expect(quadros[1]!.sons.map((s) => s.em)).toEqual([0, 1]);
  });
  it('o compasso que muda leva o número do exercício dele', () => {
    const outra = levada(8, [1, 'bumbo'], [5, 'caixa']);
    expect(rotulos([levada(4, [0, 'bumbo']), outra])).toEqual(['A levada', 'A levada 2', 'A levada 2, compasso 2']);
  });
  it('o mesmo acorde em outro lugar do teclado não vira número, que parece nome de acorde', () => {
    const acorde = (...n: number[]): Exercicio => ({ id: 'x', tipo: 'acorde', instrucao: '', nome: 'C', notas: n });
    expect(rotulos([acorde(60, 64, 67), acorde(64, 67, 72)])).toEqual(['C', 'C, outra forma']);
  });
  it('no canto de memória não entrega as notas', () => {
    expect(rotulos([cantar()])).toEqual(['As notas']);
    expect(rotulos([cantar('nenhuma')])).toEqual([]);
  });
});

describe('momentosDe', () => {
  const primeiro = (ex: Exercicio) => momentosDe(quadrosDaAula([ex])[0]!);
  it('acende uma tecla por vez, junto com o som, também quando a nota volta', () => {
    const m = primeiro(notas(60, 62, 60));
    expect(m.map((x) => x.notas)).toEqual([[60], [62], [60]]);
    expect(m[1]!.em).toBeGreaterThan(0);
  });
  it('no braço, acende a corda e a casa pedidas, e não a mesma nota em outra corda', () => {
    const [mi, si] = [{ corda: 1, casa: 0 }, { corda: 2, casa: 5 }];
    expect(primeiro({ id: 'c', tipo: 'cordas', instrucao: '', afinacao: VIOLAO, notas: [mi, si, mi] }).map((x) => x.posicoes)).toEqual([[mi], [si], [mi]]);
  });
  it('acorde soa junto: não há o que acender por partes', () => {
    expect(primeiro({ id: 'x', tipo: 'acorde', instrucao: '', nome: 'C', notas: [60, 64, 67] })).toEqual([]);
  });
  it('na grade, anda um passo de cada vez, no andamento do exercício', () => {
    const m = primeiro(levada(4, [0, 'bumbo'], [2.5, 'caixa']));
    expect(m).toHaveLength(8);
    expect(m[5]).toEqual({ em: 2.5, passo: 5 });
  });
});

describe('os dedos no teclado', () => {
  const maos = (ex: Exercicio) => quadrosDaAula([ex])[0]!.maos;
  it('no acorde e nas notas de mão parada, diz o dedo de cada tecla', () => {
    expect(maos({ id: 'x', tipo: 'acorde', instrucao: '', nome: 'C', notas: [60, 64, 67] })?.dedos).toEqual({ 60: 1, 64: 3, 67: 5 });
    expect(maos(notas(60, 62, 64, 65, 67))?.explica).toContain('Com a mão direita');
  });
  it('no braço, com a mão parada, também; quando a mão anda, não', () => {
    const cordas = (...casas: number[]): Exercicio => ({ id: 'c', tipo: 'cordas', instrucao: '', afinacao: VIOLAO, notas: casas.map((casa) => ({ corda: 6, casa })) });
    expect(quadrosDaAula([cordas(0, 1, 3)])[0]!.dedosNoBraco).toEqual([{ corda: 6, casa: 1, dedo: 1 }, { corda: 6, casa: 3, dedo: 3 }]);
    expect(quadrosDaAula([cordas(1, 9)])[0]!.dedosNoBraco).toBeUndefined();
  });
  it('quem canta não recebe dedo nenhum', () => {
    expect(maos({ id: 'c', tipo: 'cantar', instrucao: '', notas: [60, 62, 64, 65, 67], toleranciaCents: 40, segundosPorNota: 1 })).toBeUndefined();
  });
});

describe('paraTocar', () => {
  const quadro = (ex: Exercicio) => quadrosDaAula([ex])[0]!;
  it('devagar leva o dobro do tempo, com o som e a luz ainda juntos', () => {
    const q = quadro(notas(60, 62, 64));
    const { sons, momentos } = paraTocar(q, true);
    expect(sons.map((s) => s.em)).toEqual(q.sons.map((s) => s.em * 2));
    expect(momentos.map((m) => m.em)).toEqual(sons.map((s) => s.em));
  });
  it('a nota também dura o dobro, para não deixar buraco; a peça da bateria só muda de lugar', () => {
    const q = quadro(notas(60, 62));
    const dura = (sons: typeof q.sons) => sons.map((s) => ('dura' in s ? s.dura : null));
    expect(dura(paraTocar(q, true).sons)).toEqual(dura(q.sons).map((d) => d! * 2));
    expect(paraTocar(quadro(levada(4, [0, 'bumbo'], [2.5, 'caixa'])), true).momentos[5]).toEqual({ em: 5, passo: 5 });
  });
  it('na velocidade normal, nada muda', () => {
    const q = quadro(notas(60, 62));
    expect(paraTocar(q, false)).toEqual({ sons: q.sons, momentos: momentosDe(q) });
  });
  it('repetindo, a volta entra no tempo: a levada no compasso, as notas no mesmo passo', () => {
    // Um compasso de 4/4 a 60 por minuto dura quatro segundos, mesmo sem golpe no fim.
    const batida = paraTocar(quadro(levada(4, [0, 'bumbo'], [2, 'caixa'])), false, 3);
    expect(batida.sons.map((s) => s.em)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(batida.momentos.filter((m) => m.passo === 0).map((m) => m.em)).toEqual([0, 4, 8]);
    const q = quadro(notas(60, 62));
    const passo = q.sons[1]!.em;
    paraTocar(q, true, 2).sons.forEach((s, i) => expect(s.em).toBeCloseTo(passo * 2 * i));
  });
  it('o acorde que soa todo junto não repete', () => {
    const q = quadro({ id: 'a', tipo: 'acorde', instrucao: '', nome: 'C', notas: [60, 64, 67] });
    expect(paraTocar(q, false, 3).sons).toEqual(q.sons);
  });
});
