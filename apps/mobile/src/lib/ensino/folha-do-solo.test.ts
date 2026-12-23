import { expect, it } from 'vitest';
import { nomeNota } from './avaliacao';
import { folhaDoSolo } from './folha-do-solo';
import { soloNoInstrumento } from './solo-no-instrumento';

const NOTAS = [[72, 74], [72.3, 76], [72.6, 79], [80, 69], [80.3, 72], [80.6, 74]].map(([em, nota]) => ({ nota: nota!, em: em!, dura: 0.25, certeza: nota === 72 ? 0.2 : 1 }));
const folha = (onde: 'violao' | 'baixo' | 'teclado', titulo = 'Solo') => folhaDoSolo(soloNoInstrumento(NOTAS, onde)!, onde, titulo, nomeNota);

it('cada frase em tablatura, com o ponto da música e os dedos', () => {
  const html = folha('violao');
  expect(html).toContain('<h2>Frase 1, aos 1:12</h2>');
  expect(html).toContain('<h2>Frase 2, aos 1:20</h2>');
  expect(html).toContain('Mi  |-----12--15-|');
  expect(html).toContain('Dedo');
});
it('no contrabaixo são quatro cordas, e a folha avisa que mudou de oitava', () => {
  const html = folha('baixo');
  expect(html.match(/<pre>[^]*?<\/pre>/)![0].match(/\|\n|\|$/gm)).toHaveLength(4);
  expect(html).toMatch(/oitavas? abaixo da gravação/);
});
it('no teclado vão os nomes na ordem e as teclas', () => {
  const html = folha('teclado');
  expect(html).toContain('Ré · Mi · Sol');
  expect(html).toContain('<svg');
  expect(html).not.toContain('<pre>');
});
it('diz o que conferir de ouvido, e o nome da música não vira código', () => {
  expect(folha('violao')).toContain('Confira de ouvido: Dó.');
  expect(folha('violao', '<b>x</b>')).not.toContain('<b>x</b>');
});
