import { midiEscrito, nomeEscrito } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { posicao } from './ler-notas';
import { melodiaNaPauta } from './melodia-na-pauta';

const nomes = (notas: number[], tom?: string) => melodiaNaPauta(notas, tom).linhas.flat().map(nomeEscrito).join(' ');

it('o que está escrito é o que se cantou, em qualquer tom', () => {
  const todas = Array.from({ length: 13 }, (_, i) => 55 + i);
  for (const t of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const m of ['', 'm'])
    expect(melodiaNaPauta(todas, t + m).linhas.flat().map(midiEscrito)).toEqual(todas);
  expect(melodiaNaPauta(todas).linhas.flat().map(midiEscrito)).toEqual(todas);
});

it('usa o sinal do tom: sustenido em Mi, bemol em Mi bemol', () => {
  expect(nomes([64, 66, 68, 69], 'E')).toBe('Mi Fá# Sol# Lá');
  expect(nomes([63, 65, 67, 68], 'Eb')).toBe('Mi♭ Fá Sol Lá♭');
  expect(nomes([66, 65, 66], 'F#')).toBe('Fá# Mi# Fá#');
});

it('no tom menor, a sétima que prepara a volta é sustenida', () => {
  expect(nomes([62, 61, 62, 70, 69], 'Dm')).toBe('Ré Dó# Ré Si♭ Lá');
});

it('o Dó♭ e o Si# ficam na oitava certa', () => {
  expect(melodiaNaPauta([59, 60], 'Ebm').linhas.flat().map(midiEscrito)).toEqual([59, 60]);
  expect(nomes([59], 'Ebm')).toBe('Dó♭');
});

it('voz grave vai para a clave de fá e voz aguda para a de sol, sem sumir do desenho', () => {
  expect(melodiaNaPauta([45, 48, 50]).clave).toBe('fa');
  expect(melodiaNaPauta([64, 67, 72]).clave).toBe('sol');
  for (let n = 40; n <= 84; n++) {
    const { clave, linhas } = melodiaNaPauta([n]);
    expect(posicao(linhas[0]![0]!, clave)).toBeGreaterThanOrEqual(-4);
    expect(posicao(linhas[0]![0]!, clave)).toBeLessThanOrEqual(12);
  }
});

it('a melodia comprida quebra em linhas parecidas', () => {
  const tamanhos = (n: number) => melodiaNaPauta(Array(n).fill(60)).linhas.map((l) => l.length);
  expect(tamanhos(6)).toEqual([6]);
  expect(tamanhos(7)).toEqual([4, 3]);
  expect(tamanhos(16)).toEqual([6, 5, 5]);
});
