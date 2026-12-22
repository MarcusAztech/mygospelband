import type { Musica, VersaoMusica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { lerListaColada } from './lista-colada';
import { musicasDaPlanilha, planilhaDasMusicas } from './planilha';

const v = (p: Partial<VersaoMusica>): VersaoMusica => ({ id: 'v', nome: 'Ao vivo', interprete: 'Banda X', tom: 'G', bpm: null, compasso: '4/4', duracaoSegundos: 312,
  links: [{ servico: 'youtube', url: 'https://youtu.be/a' }, { servico: 'spotify', url: 'https://open.spotify.com/b' }] as VersaoMusica['links'], mapa: [], observacoes: null, principal: true, daIgreja: true, ...p });
const m = (p: Partial<Musica>): Musica => ({ id: 'm', titulo: 'Zelo', autores: ['Fulana'], camada: 'igreja', tomOriginal: null, bpm: null, temas: ['ceia'], origemDeclarada: 'Composição', versoes: [v({})],
  uso: { ultimaVez: '2026-12-21T01:00:00.000Z', ultimoTom: 'G', proximaVez: null, vezesRecentes: 12 }, ...p });

it('uma linha por versão da igreja, em ordem de título', () => {
  const linhas = planilhaDasMusicas([m({ versoes: [v({}), v({ nome: 'Acústica', interprete: null, tom: 'A', links: [] }), v({ nome: 'Referência', daIgreja: false })] }), m({ titulo: 'Água', versoes: [], tomOriginal: 'D' })]).trim().split('\r\n');
  expect(linhas).toHaveLength(4);
  expect(linhas[1]).toMatch(/^Água;;D;/);
  expect(linhas[2]).toBe('Zelo;Banda X;G;;https://youtu.be/a;Ao vivo;Fulana;4/4;5:12;https://open.spotify.com/b;Ceia;Composição;20/12/2026;12');
  expect(linhas[3]).toMatch(/^Zelo;;A;;;Acústica;/);
});

it('colada de volta, título, artista, tom e link voltam, e as vezes tocadas não viram BPM', () => {
  const texto = planilhaDasMusicas([m({})]).replaceAll(';', '\t');
  expect(lerListaColada(texto.replace('\uFEFF', ''))[0]).toMatchObject({ titulo: 'Zelo', interprete: 'Banda X', tom: 'G', bpm: null, link: 'https://youtu.be/a' });
  expect(lerListaColada(planilhaDasMusicas([m({})]))[0]).toMatchObject({ titulo: 'Zelo', bpm: null });
});

it('deixa de fora a música pública que a igreja nunca usou', () => {
  const publica = m({ camada: 'nosso', versoes: [v({ daIgreja: false })], uso: undefined });
  expect(musicasDaPlanilha([publica, m({}), { ...publica, versoes: [v({})] }])).toHaveLength(2);
});
