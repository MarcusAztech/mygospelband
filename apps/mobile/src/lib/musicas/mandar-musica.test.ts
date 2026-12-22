import type { VersaoMusica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { mensagemDaMusica } from './mandar-musica';

const versao: VersaoMusica = {
  id: 'v', nome: 'Ao vivo', interprete: 'Banda Tal', tom: 'G', bpm: 72, compasso: null, duracaoSegundos: null, principal: true, daIgreja: true, observacoes: 'Entrada só com violão',
  links: [{ servico: 'youtube', url: 'https://youtu.be/a' }, { servico: 'cifraclub', url: 'https://www.cifraclub.com.br/x/y/' }], mapa: [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 2, noVideo: 40 }],
};

it('conta a versão, o mapa e onde ouvir', () => {
  expect(mensagemDaMusica({ titulo: 'Uma', autores: ['Fulana'] }, versao).split('\n')).toEqual([
    '*Uma* (tom G)', 'Ao vivo · Banda Tal · 72 BPM', 'Autoria: Fulana', '', 'Mapa: Verso · Refrão 2x', '', 'Entrada só com violão', '',
    'YouTube: https://youtu.be/a', 'Cifra Club: https://www.cifraclub.com.br/x/y/',
  ]);
  expect(mensagemDaMusica({ titulo: 'Uma', autores: [] }, { ...versao, tom: null, observacoes: null, links: [], mapa: [] })).toBe('*Uma*\nAo vivo · Banda Tal · 72 BPM');
});
