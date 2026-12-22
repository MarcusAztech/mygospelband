import type { Musica, VersaoMusica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { paraGravar, perguntas, semResposta } from './completar';
import { paraCompletar } from './dados';

const versao: VersaoMusica = {
  id: 'v', nome: 'Ao vivo', interprete: 'Banda Tal', tom: null, bpm: 72, compasso: '4/4', duracaoSegundos: 300,
  links: [{ servico: 'youtube', url: 'https://youtu.be/1' }], mapa: [{ parte: 'Verso', vezes: 2 }], observacoes: 'Só voz', principal: true, daIgreja: true,
};
const musica = (extra: Partial<Musica> = {}): Musica => ({
  id: 'm', titulo: 'Uma', autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: ['ceia'], origemDeclarada: 'teste', versoes: [], ...extra,
});

it('pergunta só o que falta e inclui na fila quem está só sem compositor', () => {
  expect(perguntas(musica({ versoes: [versao] }))).toEqual({ autores: true, interprete: false, tom: true, bpm: false, duracao: false, temas: false, links: false });
  expect(perguntas(musica({ temas: [], versoes: [{ ...versao, bpm: null }] }))).toMatchObject({ bpm: true, temas: true });
  expect(perguntas(musica({ temas: [], camada: 'nosso' })).temas).toBe(false);
  const pronta = musica({ autores: ['Fulana'], tomOriginal: 'G', versoes: [versao] });
  expect(paraCompletar([pronta, { ...pronta, id: 'n', autores: [] }, { ...pronta, camada: 'nosso', autores: [] }]).map((m) => m.id)).toEqual(['n']);
  expect(paraCompletar([{ ...pronta, versoes: [{ ...versao, bpm: null }] }])).toHaveLength(1);
});

it('grava a resposta sem mexer no resto da versão', () => {
  const g = paraGravar(musica({ versoes: [versao] }), { ...semResposta, tom: 'D' })!;
  expect(g.musica).toBeNull();
  expect(g.versao).toEqual({ id: 'v', corpo: {
    nome: 'Ao vivo', interprete: 'Banda Tal', tom: 'D', bpm: 72, compasso: '4/4', duracaoSegundos: 300,
    links: ['https://youtu.be/1'], mapa: [{ parte: 'Verso', vezes: 2, observacao: undefined }], observacoes: 'Só voz', principal: true,
  } });
});

it('sem versão da igreja cria uma, e compositor vai para a música', () => {
  const g = paraGravar(musica(), { ...semResposta, autores: 'Fulana, Beltrano', interprete: 'Banda', duracao: '4:05' })!;
  expect(g.musica).toMatchObject({ titulo: 'Uma', autores: ['Fulana', 'Beltrano'], temas: ['ceia'], origemDeclarada: 'teste' });
  expect(g.versao).toMatchObject({ corpo: { nome: 'Banda', duracaoSegundos: 245 } });
  expect(g.versao).not.toHaveProperty('id');
  const referencia = paraGravar(musica({ camada: 'comunidade', versoes: [{ ...versao, daIgreja: false }] }), { ...semResposta, tom: 'E' })!;
  expect(referencia.versao).not.toHaveProperty('id');
  expect(referencia.versao!.corpo).toMatchObject({ nome: 'Ao vivo', tom: 'E' });
});

it('andamento vai para a versão e momento para a música, sem apagar o compositor', () => {
  const g = paraGravar(musica({ autores: ['Fulana'], temas: [], versoes: [{ ...versao, bpm: null }] }), { ...semResposta, bpm: '96', temas: ['oferta'] })!;
  expect(g.versao!.corpo).toMatchObject({ bpm: 96, interprete: 'Banda Tal' });
  expect(g.musica).toMatchObject({ autores: ['Fulana'], temas: ['oferta'] });
  expect(paraGravar(musica(), { ...semResposta, bpm: '9' })).toBeNull();
});

it('sem link para ouvir entra na fila, e o link vai para a versão', () => {
  const muda = musica({ autores: ['Fulana'], tomOriginal: 'G', versoes: [{ ...versao, links: [] }] });
  expect(perguntas(muda).links).toBe(true);
  expect(paraCompletar([muda])).toHaveLength(1);
  expect(paraGravar(muda, { ...semResposta, links: ['https://youtu.be/2'] })!.versao).toMatchObject({ id: 'v', corpo: { links: ['https://youtu.be/2'], bpm: 72 } });
});

it('nada respondido ou duração errada não grava', () => {
  expect(paraGravar(musica(), semResposta)).toBeNull();
  expect(paraGravar(musica(), { ...semResposta, duracao: 'x' })).toBeNull();
});
