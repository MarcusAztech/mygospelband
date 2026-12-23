import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { ferramentaDaAula } from './ferramenta-da-aula';
import { RUDIMENTOS } from './rudimentos';

const progressao = (nomes: string) => ({ id: 'e', tipo: 'progressao', instrucao: '', acordes: nomes.split(' ').map((nome) => ({ nome, notas: [60] })) }) as Exercicio;
const acompanhar = (nomes: string, mais: object = {}) => ({ id: 'e', tipo: 'acompanhar', instrucao: '', bpm: 70, tempos: 16, acordes: nomes.split(' ').map((nome, i) => ({ nome, notas: [60], tempo: i * 4 })), ...mais }) as Exercicio;
const banda = (...exercicios: Exercicio[]) => ferramentaDaAula({ id: 'teclado-9-9', exercicios })?.rota;

describe('a banda com os acordes da aula', () => {
  it('leva os acordes, o andamento e o compasso do último exercício', () => {
    expect(banda(progressao('C G Am F'), acompanhar('G D Em C', { bpm: 50, compasso: '6/8' }))).toEqual({ pathname: '/acordes', params: { modo: 'tocar', acordes: 'G D Em C', bpm: '50', compasso: '6/8' } });
    expect(banda(progressao('C G Am F'))).toEqual({ pathname: '/acordes', params: { modo: 'tocar', acordes: 'C G Am F' } });
  });

  it('acorde repetido conta uma vez, e a volta não repete o primeiro', () => {
    expect(banda(acompanhar('G G D D Em Em C C'))).toMatchObject({ params: { acordes: 'G D Em C' } });
    expect(banda(progressao('Am F C G Am'))).toMatchObject({ params: { acordes: 'Am F C G' } });
  });

  it('com menos de três acordes diferentes procura num exercício anterior, ou não oferece', () => {
    expect(banda(progressao('Am Dm G C'), acompanhar('Am Dm Am Dm'))).toMatchObject({ params: { acordes: 'Am Dm G C' } });
    expect(banda(progressao('C C/E C/G'))).toBeUndefined();
    expect(banda(progressao('G ? Em C'))).toBeUndefined();
    expect(ferramentaDaAula({ id: 'teclado-1-1', exercicios: [] })).toBeNull();
  });
});

describe('as outras ferramentas', () => {
  it('a aula de afinar leva ao afinador, a de fôlego à respiração e a de virada às mãos', () => {
    expect(ferramentaDaAula({ id: 'baixo-1-1', exercicios: [] })?.rota).toBe('/ferramentas');
    expect(ferramentaDaAula({ id: 'voz-5-4', exercicios: [] })?.rota).toBe('/respirar');
    expect(ferramentaDaAula({ id: 'bateria-6-4', exercicios: [] })?.rota).toMatchObject({ pathname: '/maos' });
  });

  it('todo exercício de mão indicado existe', () => {
    const ids = RUDIMENTOS.map((r) => r.id as string);
    for (let m = 1; m <= 7; m++) for (let a = 1; a <= 6; a++) {
      const rota = ferramentaDaAula({ id: `bateria-${m}-${a}`, exercicios: [] })?.rota as { params: { exercicio: string } } | undefined;
      if (rota) expect(ids).toContain(rota.params.exercicio);
    }
  });
});
