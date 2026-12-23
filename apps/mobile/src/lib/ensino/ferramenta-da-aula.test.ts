import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { lerPartes } from './bateria-na-musica';
import { DE_CORDA, DE_TECLA } from './exercicios-de-dedo';
import { ferramentaDaAula } from './ferramenta-da-aula';
import { VIRADAS } from './viradas';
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

describe('a banda sem o instrumento da aula', () => {
  const noTempo = (tipo: 'levada' | 'batida', bpm: number, compasso?: string) => ({ id: 'e', tipo, instrucao: '', bpm, tempos: 8, golpes: [], ...(compasso && { compasso }) }) as unknown as Exercicio;
  const params = (id: string, ...exercicios: Exercicio[]) => (ferramentaDaAula({ id, exercicios })?.rota as { params?: object } | undefined)?.params;

  it('na bateria, toca sem a bateria, no andamento e no compasso do último exercício', () => {
    expect(params('bateria-3-4', noTempo('levada', 44, '6/8'), noTempo('levada', 50, '6/8'))).toEqual({ modo: 'tocar', acordes: 'G D Em C', bpm: '50', compasso: '6/8', fora: 'bateria' });
    expect(params('bateria-2-2', noTempo('levada', 76))).toEqual({ modo: 'tocar', acordes: 'G D Em C', bpm: '76', fora: 'bateria' });
  });

  it('no baixo tira o baixo, e no violão os acordes', () => {
    expect(params('baixo-3-1', noTempo('batida', 88))).toMatchObject({ bpm: '88', fora: 'baixo' });
    expect(params('violao-3-1', noTempo('batida', 70))).toMatchObject({ fora: 'acordes' });
  });

  it('aula de baixo só com notas leva os acordes dela', () => {
    expect(params('baixo-4-1')).toMatchObject({ acordes: 'G D/F# Em C G/B Am', fora: 'baixo' });
  });

  it('no primeiro módulo ainda é cedo para a banda', () => {
    expect(ferramentaDaAula({ id: 'bateria-1-3', exercicios: [noTempo('levada', 70)] })).toBeNull();
  });

  it('compasso que a banda não toca não é oferecido', () => {
    expect(ferramentaDaAula({ id: 'bateria-2-2', exercicios: [noTempo('levada', 70, '12/8')] })).toBeNull();
  });
});

describe('as outras ferramentas', () => {
  it('a aula de afinar leva ao afinador, a de fôlego à respiração e a de semicolcheia às mãos', () => {
    expect(ferramentaDaAula({ id: 'baixo-1-1', exercicios: [] })?.rota).toBe('/ferramentas');
    expect(ferramentaDaAula({ id: 'voz-5-4', exercicios: [] })?.rota).toBe('/respirar');
    expect(ferramentaDaAula({ id: 'bateria-6-4', exercicios: [] })?.rota).toMatchObject({ pathname: '/maos' });
  });

  it('a aula de oitava e a de chegar por meio tom levam à linha de baixo', () => {
    expect(ferramentaDaAula({ id: 'baixo-2-2', exercicios: [] })?.rota).toMatchObject({ pathname: '/linha-de-baixo', params: { estilo: 'oitava' } });
    expect(ferramentaDaAula({ id: 'baixo-4-3', exercicios: [] })?.rota).toMatchObject({ params: { estilo: 'passagem' } });
  });

  it('as aulas de inversão, das duas mãos e da oração levam às mãos no teclado', () => {
    expect(ferramentaDaAula({ id: 'teclado-2-4', exercicios: [] })?.rota).toMatchObject({ pathname: '/acompanhar-no-teclado', params: { jeito: 'segurar' } });
    expect(ferramentaDaAula({ id: 'teclado-2-5', exercicios: [] })?.rota).toMatchObject({ params: { jeito: 'vai-e-vem' } });
    expect(ferramentaDaAula({ id: 'teclado-4-6', exercicios: [] })?.rota).toMatchObject({ params: { jeito: 'quebrado' } });
  });

  it('as aulas de acorde pequeno e da forma que anda levam à guitarra nos acordes', () => {
    expect(ferramentaDaAula({ id: 'guitarra-2-2', exercicios: [] })?.rota).toMatchObject({ pathname: '/guitarra-nos-acordes', params: { forma: 'power' } });
    expect(ferramentaDaAula({ id: 'guitarra-4-1', exercicios: [] })?.rota).toMatchObject({ params: { forma: 'pequenos', jeito: 'segurar' } });
    expect(ferramentaDaAula({ id: 'guitarra-4-2', exercicios: [] })?.rota).toMatchObject({ params: { forma: 'pequenos', jeito: 'quebrado' } });
  });

  it('as aulas de batida, de dedilhado e de capotraste levam ao violão nos acordes', () => {
    expect(ferramentaDaAula({ id: 'violao-3-3', exercicios: [] })?.rota).toMatchObject({ pathname: '/violao-nos-acordes', params: { jeito: 'batida' } });
    expect(ferramentaDaAula({ id: 'violao-4-4', exercicios: [] })?.rota).toMatchObject({ pathname: '/violao-nos-acordes', params: { acordes: 'Ab Eb Fm Db' } });
    expect(ferramentaDaAula({ id: 'violao-4-5', exercicios: [] })?.rota).toMatchObject({ params: { jeito: 'dedilhado' } });
  });

  it('as aulas que vão da estrofe ao refrão levam à bateria na música', () => {
    for (const id of ['bateria-3-3', 'bateria-5-1']) expect(ferramentaDaAula({ id, exercicios: [] })?.rota).toMatchObject({ pathname: '/bateria-na-musica' });
    const partes = (ferramentaDaAula({ id: 'bateria-3-3', exercicios: [] })!.rota as unknown as { params: { partes: string } }).params.partes;
    expect(lerPartes(partes).map((p) => p.nome)).toEqual(['Verso', 'Refrão']);
  });

  it('a aula de virada leva às viradas do compasso dela', () => {
    expect(ferramentaDaAula({ id: 'bateria-3-2', exercicios: [] })?.rota).toEqual({ pathname: '/viradas', params: { compasso: '4/4', tamanho: 'media' } });
    expect(ferramentaDaAula({ id: 'bateria-7-4', exercicios: [] })?.rota).toEqual({ pathname: '/viradas', params: { compasso: '6/8', tamanho: 'inteira' } });
  });

  it('a aula de segurar a nota leva à voz desenhada', () => {
    expect(ferramentaDaAula({ id: 'voz-3-1', exercicios: [] })?.rota).toBe('/ver-voz');
  });

  it('as aulas de segunda voz e de três vozes levam às vozes de apoio', () => {
    for (const id of ['voz-5-1', 'voz-6-4', 'voz-7-4']) expect(ferramentaDaAula({ id, exercicios: [] })?.rota).toMatchObject({ pathname: '/vozes-de-apoio' });
  });

  it('aula de dedo leva ao exercício no instrumento e na mão dela', () => {
    expect(ferramentaDaAula({ id: 'teclado-1-4', exercicios: [] })?.rota).toEqual({ pathname: '/dedos', params: { instrumento: 'teclado', exercicio: 'cinco', mao: 'E' } });
    expect(ferramentaDaAula({ id: 'baixo-1-2', exercicios: [] })?.rota).toMatchObject({ params: { instrumento: 'baixo' } });
  });

  it('todo exercício de dedo indicado existe no instrumento', () => {
    for (const instrumento of ['teclado', 'violao', 'guitarra', 'baixo']) {
      const ids = (instrumento === 'teclado' ? DE_TECLA : DE_CORDA).map((e) => e.id);
      for (let m = 1; m <= 7; m++) for (let a = 1; a <= 6; a++) {
        const rota = ferramentaDaAula({ id: `${instrumento}-${m}-${a}`, exercicios: [] })?.rota as { pathname?: string; params: { instrumento: string; exercicio: string } } | undefined;
        if (rota?.pathname === '/dedos') expect([rota.params.instrumento, ids.includes(rota.params.exercicio)]).toEqual([instrumento, true]);
      }
    }
  });

  it('estrofe e refrão, e subir o tom no fim, viram a música em partes sem o instrumento da pessoa', () => {
    const rota = (id: string) => ferramentaDaAula({ id, exercicios: [] })?.rota as { pathname: string; params: Record<string, string> } | undefined;
    for (const id of ['violao-5-4', 'guitarra-5-4', 'teclado-5-4', 'baixo-5-4']) expect(lerPartes(rota(id)?.params.partes).map((p) => p.jeito)).toEqual(['calma', 'cheia']);
    for (const id of ['violao-5-3', 'teclado-5-3', 'baixo-5-1', 'voz-5-3']) expect(lerPartes(rota(id)?.params.partes).at(-1)!.acordes).toEqual(['A', 'E', 'F#m', 'D']);
    expect([rota('baixo-5-4')!.params.fora, rota('violao-5-4')!.params.fora, rota('voz-5-3')!.params.fora]).toEqual(['baixo', 'acordes', undefined]);
  });
  it('todo exercício de mão e toda virada indicados existem', () => {
    const ids = RUDIMENTOS.map((r) => r.id as string);
    for (let m = 1; m <= 7; m++) for (let a = 1; a <= 6; a++) {
      const rota = ferramentaDaAula({ id: `bateria-${m}-${a}`, exercicios: [] })?.rota as { pathname: string; params: Record<string, string> } | undefined;
      if (rota?.pathname === '/viradas') expect(VIRADAS.some((v) => v.compasso === rota.params.compasso && v.tamanho === rota.params.tamanho)).toBe(true);
      else if (rota?.pathname === '/bateria-na-musica') expect(lerPartes(rota.params.partes).length).toBeGreaterThan(1);
      else if (rota) expect(ids).toContain(rota.params.exercicio);
    }
  });
});
