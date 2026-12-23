import { expect, it } from 'vitest';
import { lerSequencia, MAXIMO_DE_ACORDES } from './sequencia';

const acordes = (texto: string) => lerSequencia(texto).acordes;

it('separa por espaço, traço, barra de compasso, vírgula ou linha', () => {
  for (const texto of ['G D Em C', 'G - D - Em - C', '| G | D | Em | C |', 'G, D, Em, C', 'G D\nEm C', '  G  D | Em – C ']) expect(acordes(texto)).toEqual(['G', 'D', 'Em', 'C']);
});

it('não quebra o acorde que tem barra, parênteses ou sinal', () => {
  expect(acordes('G D/F# Bm7(b5) C7(9,13) F#m7')).toEqual(['G', 'D/F#', 'Bm7(b5)', 'C7(9,13)', 'F#m7']);
});

it('o % repete o acorde de antes, como nas cifras', () => {
  expect(acordes('G % D')).toEqual(['G', 'G', 'D']);
  expect(lerSequencia('% G')).toEqual({ acordes: ['G'], naoEntendi: ['%'] });
});

it('aceita a primeira letra minúscula e diz o que não entendeu', () => {
  expect(lerSequencia('g am H7 d/f# xis')).toEqual({ acordes: ['G', 'Am', 'D/F#'], naoEntendi: ['H7', 'xis'] });
});

it('vazio não é erro, e sequência comprida para no limite', () => {
  expect(lerSequencia('  ')).toEqual({ acordes: [], naoEntendi: [] });
  expect(acordes(Array(40).fill('G').join(' '))).toHaveLength(MAXIMO_DE_ACORDES);
});
