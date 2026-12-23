import { expect, it } from 'vitest';
import { guardarSequencia, lerGuardadas, linkDaSequencia, MAXIMO_GUARDADAS, type SequenciaGuardada } from './sequencias-guardadas';

const s = (acordes: string, mais: Partial<SequenciaGuardada> = {}): SequenciaGuardada => ({ acordes, bpm: 70, compasso: '4/4', cada: '1', ...mais });

it('a mais nova vem primeiro, e os mesmos acordes no mesmo compasso trocam em vez de repetir', () => {
  const uma = guardarSequencia(guardarSequencia([], s('G D Em C')), s('A E F#m D'));
  expect(uma.map((x) => x.acordes)).toEqual(['A E F#m D', 'G D Em C']);
  expect(guardarSequencia(uma, s('G D Em C', { bpm: 90 }))).toEqual([s('G D Em C', { bpm: 90 }), s('A E F#m D')]);
  expect(guardarSequencia(uma, s('G D Em C', { compasso: '6/8' }))).toHaveLength(3);
});

it('passando do limite, sai a mais antiga', () => {
  const cheia = Array.from({ length: MAXIMO_GUARDADAS }, (_, i) => s(`C G Am F ${'D '.repeat(i + 1).trim()}`));
  const nova = guardarSequencia(cheia, s('E A'));
  expect(nova).toHaveLength(MAXIMO_GUARDADAS);
  expect(nova[0]!.acordes).toBe('E A');
  expect(nova).not.toContainEqual(cheia.at(-1));
});

it('o que está estragado no aparelho é deixado de lado', () => {
  expect(lerGuardadas(null)).toEqual([]);
  expect(lerGuardadas('{oi')).toEqual([]);
  expect(lerGuardadas('{"a":1}')).toEqual([]);
  expect(lerGuardadas(JSON.stringify([s('G C'), { acordes: 3 }, null, s('D A', { compasso: '9/9' as never })]))).toEqual([s('G C')]);
});

it('o link abre a banda com tudo, inclusive acorde com sustenido e barra', () => {
  expect(linkDaSequencia('https://app.exemplo', s('G D/F# Em', { bpm: 82, compasso: '6/8', cada: '2' })))
    .toBe('https://app.exemplo/acordes?modo=tocar&acordes=G%20D%2FF%23%20Em&bpm=82&compasso=6%2F8&cada=2');
});

it('o jeito da banda vai junto, e a guardada antes de ele existir continua valendo', () => {
  expect(lerGuardadas(JSON.stringify([s('G C', { jeito: 'calma' }), s('D A')]))).toEqual([s('G C', { jeito: 'calma' }), s('D A')]);
  expect(lerGuardadas(JSON.stringify([s('G C', { jeito: 'xote' as never })]))).toEqual([]);
  expect(linkDaSequencia('https://app.exemplo', s('G C', { jeito: 'calma' }))).toBe('https://app.exemplo/acordes?modo=tocar&acordes=G%20C&bpm=70&compasso=4%2F4&cada=1&jeito=calma');
});
