import { expect, it } from 'vitest';
import { novaParte } from './bateria-na-musica';
import { folhaDaMusica } from './folha-da-musica';

const verso = { ...novaParte('Verso', 6), acordes: ['G_D/F#', 'Em', 'C'] };
const folha = (nome = 'Domingo', partes = [verso, novaParte('Refrão', 4)]) => folhaDaMusica(nome, { partes, bpm: 72, compasso: '4/4' });
const compassos = (html: string) => [...html.matchAll(/<span class="compasso">(.*?)<\/span>/g)].map((m) => m[1]!.replaceAll('&#47;', '/'));

it('escreve todos os compassos de cada parte, repetindo os acordes como a banda toca', () => {
  expect(compassos(folha()).slice(0, 6)).toEqual(['<b>G</b><b>D/F#</b>', '<b>Em</b>', '<b>C</b>', '<b>G</b><b>D/F#</b>', '<b>Em</b>', '<b>C</b>']);
  expect(compassos(folha())).toHaveLength(10);
  expect(folha()).toContain('72 BPM, em 4/4');
});
it('parte igual a uma de antes não se escreve de novo', () => {
  const html = folha('Domingo', [verso, novaParte('Refrão', 4), verso]);
  expect(compassos(html)).toHaveLength(10);
  expect(html).toContain('Igual ao Verso de antes');
});
it('o nome que a pessoa deu não vira código na página, e sem nome a folha tem título', () => {
  expect(folha('<script>x</script>', [{ ...verso, nome: '<b>Ponte' }])).not.toMatch(/<script>|<b>Ponte/);
  expect(folha(' ')).toContain('<h1>Música em partes</h1>');
});
