import { expect, it } from 'vitest';
import { novaParte } from './bateria-na-musica';
import { escreverMusicas, guardarMusica, lerMusicas, MAXIMO_DE_MUSICAS, type MusicaGuardada } from './musicas-guardadas';

const musica = (nome: string, bpm = 70): MusicaGuardada => ({ nome, partes: [novaParte('Verso', 2)], bpm, compasso: '4/4' });

it('a mesma música guardada de novo fica no lugar da antiga, sem ligar para maiúscula nem espaço', () => {
  expect(guardarMusica([musica('Louvor'), musica('Outra')], musica(' louvor ', 90))).toEqual([musica('louvor', 90), musica('Outra')]);
});
it('com a lista cheia, não apaga nenhuma sozinha: devolve nulo', () => {
  const cheia = Array.from({ length: MAXIMO_DE_MUSICAS }, (_, i) => musica(`Música ${i}`));
  expect(guardarMusica(cheia, musica('Mais uma'))).toBeNull();
  expect(guardarMusica(cheia, musica('Música 3', 100))).toHaveLength(MAXIMO_DE_MUSICAS);
});
it('sem nome não guarda', () => expect(guardarMusica([], musica('  '))).toBeNull());
it('vai e volta, pulando o que não entende', () => {
  const lista = [musica('Louvor'), { ...musica('Outra'), compasso: '6/8' as const }];
  expect(lerMusicas(escreverMusicas(lista))).toEqual(lista);
  expect(lerMusicas(JSON.stringify([{ nome: 'Quebrada', musica: '' }, null, { musica: 'Verso~2' }]))).toEqual([]);
  expect(lerMusicas(null)).toEqual([]);
  expect(lerMusicas('{"a":1}')).toEqual([]);
});
