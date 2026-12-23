import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { acordesPorParte, ferramentaDoInstrumento, lerPartes, partesNoEndereco } from './acordes-da-musica';

const musica = (partes: object[], outros: object = {}) => ({
  id: 'musica-inteira', tipo: 'musica', instrucao: '', bpm: 72, compasso: '4/4', tempos: 64, golpes: [{ tempo: 0 }], partes, ...outros,
}) as unknown as Extract<Exercicio, { tipo: 'musica' }>;

describe('acordesPorParte', () => {
  it('cada parte uma vez, com um acorde por compasso', () => {
    expect(acordesPorParte(musica([
      { nome: 'Verso', tempo: 0, compassos: 4, acordes: ['C', 'G', 'Am', 'F'] },
      { nome: 'Refrão (1 de 2)', tempo: 16, compassos: 4, acordes: ['F', 'G'] },
      { nome: 'Refrão (2 de 2)', tempo: 32, compassos: 4, acordes: ['F', 'G'] },
    ]))).toEqual([{ partes: ['Verso'], acordes: ['C', 'G', 'Am', 'F'] }, { partes: ['Refrão'], acordes: ['F', 'F', 'G', 'G'] }]);
  });
  it('partes com os mesmos acordes ficam juntas', () => {
    expect(acordesPorParte(musica([{ nome: 'Verso', tempo: 0, compassos: 2, acordes: ['C', 'G'] }, { nome: 'Final', tempo: 8, compassos: 2, acordes: ['C', 'G'] }])).map((p) => p.partes)).toEqual([['Verso', 'Final']]);
  });
  it('quando a troca é mais rápida, os acordes dividem o compasso', () => {
    expect(acordesPorParte(musica([{ nome: 'Ponte', tempo: 0, compassos: 2, acordes: ['C', 'G', 'Am', 'F'] }]))[0]).toMatchObject({ acordes: ['C_G', 'Am_F'] });
  });
  it('no 2/4, dois compassos da música enchem um da ferramenta', () => {
    expect(acordesPorParte(musica([{ nome: 'Verso', tempo: 0, compassos: 8, acordes: ['C', 'G', 'Am', 'F'] }], { compasso: '2/4' }))[0]).toMatchObject({ acordes: ['C', 'G', 'Am', 'F'] });
  });
  it('sem acordes, sem os que o app entende, ou em compasso que a banda não toca, nada', () => {
    expect(acordesPorParte(musica([{ nome: 'Verso', tempo: 0, compassos: 4 }, { nome: 'Solo', tempo: 16, compassos: 4, acordes: ['xx'] }]))).toEqual([]);
    expect(acordesPorParte(musica([{ nome: 'Verso', tempo: 0, compassos: 4, acordes: ['C'] }], { compasso: '5/4' }))).toEqual([]);
  });
  it('não passa do que a ferramenta aceita', () => {
    expect(acordesPorParte(musica([{ nome: 'Verso', tempo: 0, compassos: 24, acordes: Array.from({ length: 24 }, (_, i) => (i % 5 ? 'C' : 'G')) }]))[0]!.acordes).toHaveLength(16);
  });
});

it('cada instrumento abre a ferramenta dele, com os acordes, o andamento e o compasso', () => {
  const rota = (i: Parameters<typeof ferramentaDoInstrumento>[0]) => ferramentaDoInstrumento(i)?.rota(['C', 'G'], musica([], { compasso: '12/8' }));
  expect(rota('baixo')).toEqual({ pathname: '/linha-de-baixo', params: { acordes: 'C G', bpm: '72', compasso: '6/8' } });
  expect(ferramentaDoInstrumento('baixo')!.rota(['C_G', 'Am'], musica([]))).toMatchObject({ params: { acordes: 'C G | Am' } });
  expect(rota('teclado')).toMatchObject({ pathname: '/acompanhar-no-teclado' });
  expect(rota('voz')).toMatchObject({ pathname: '/vozes-de-apoio' });
  expect(rota('guitarra')).toMatchObject({ pathname: '/guitarra-nos-acordes' });
  expect(rota('violao')).toMatchObject({ pathname: '/violao-nos-acordes' });
  expect(ferramentaDoInstrumento('bateria')).toBeNull();
});

describe('as partes no endereço da tela de batidas', () => {
  const duas = musica([{ nome: 'Verso', tempo: 0, compassos: 4, acordes: ['C', 'G', 'Am', 'F'] }, { nome: 'Ponte', tempo: 16, compassos: 2, acordes: ['C', 'G', 'Am', 'F'] }]);
  it('voltam com o nome e os acordes do jeito que a pessoa escreveria', () => {
    expect(lerPartes(partesNoEndereco(duas))).toEqual([{ nome: 'Verso', acordes: 'C G Am F' }, { nome: 'Ponte', acordes: 'C G | Am F' }]);
  });
  it('sem acordes não vai nada, e endereço estragado não derruba a tela', () => {
    expect(partesNoEndereco(musica([{ nome: 'Verso', tempo: 0, compassos: 4 }]))).toBeUndefined();
    expect([undefined, '', '{', '3', '[1]', '[{"nome":1,"acordes":"C"}]'].map(lerPartes)).toEqual([[], [], [], [], [], []]);
  });
});
