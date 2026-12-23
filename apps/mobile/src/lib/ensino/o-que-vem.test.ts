import { describe, expect, it } from 'vitest';
import type { Exercicio } from '@mgb/contratos';
import { nomeNaAula } from './avaliacao';
import { oQueVem } from './o-que-vem';

const VIOLAO = [40, 45, 50, 55, 59, 64];

describe('oQueVem', () => {
  it('diz a nota seguinte, com o nome que a aula usa, e nada depois da última', () => {
    const ex: Exercicio = { id: 'n', tipo: 'notas', instrucao: '', notas: [60, 63] };
    expect(oQueVem(ex, 0, nomeNaAula)).toBe('Depois: Ré#');
    expect(oQueVem(ex, 1, nomeNaAula)).toBeNull();
    expect(oQueVem(ex, 2, nomeNaAula)).toBeNull();
  });
  it('diz o acorde seguinte no teclado e no violão', () => {
    expect(oQueVem({ id: 'p', tipo: 'progressao', instrucao: '', acordes: [{ nome: 'C', notas: [60] }, { nome: 'G', notas: [55] }] }, 0, nomeNaAula)).toBe('Depois: G');
    expect(oQueVem({ id: 'c', tipo: 'cifras', instrucao: '', afinacao: VIOLAO, acordes: [{ nome: 'Em', casas: [0] }, { nome: 'D', casas: [2] }] }, 0, nomeNaAula)).toBe('Depois: D');
  });
  it('no braço diz onde, porque a mesma nota existe em mais de um lugar', () => {
    const ex: Exercicio = { id: 'b', tipo: 'cordas', instrucao: '', afinacao: VIOLAO, notas: [{ corda: 6, casa: 3 }, { corda: 5, casa: 0 }, { corda: 5, casa: 2 }] };
    expect(oQueVem(ex, 0, nomeNaAula)).toBe('Depois: Lá, 5ª corda solta');
    expect(oQueVem(ex, 1, nomeNaAula)).toBe('Depois: Si, 5ª corda, casa 2');
  });
  it('a mesma nota ou o mesmo acorde de novo é dito assim', () => {
    expect(oQueVem({ id: 'n', tipo: 'notas', instrucao: '', notas: [60, 60] }, 0, nomeNaAula)).toBe('Depois: de novo');
  });
});
