import type { ItemRepertorio, Letra } from '@mgb/contratos';
import { contraste } from '../cor';
import { describe, expect, it } from 'vitest';
import { acharTela, blocosDoCulto, comandoDaTecla, fileirasDoCulto, fundoDaImagem, fundosDoTelao, tamanhoDaLetra, telaDoAviso, telasDaLetra, telasDoCulto, telasDoTexto, vestir } from './telao';

describe('telasDaLetra', () => {
  it('tira os acordes e começa outra tela a cada parte e linha em branco', () => {
    expect(telasDaLetra('[Verso]\nG      D/F#\nPrimeira linha\nSegun[C]da linha\n\nTerceira\n\n[Refrão]\nEm  C\nCoro')).toEqual([
      { parte: 'Verso', linhas: ['Primeira linha', 'Segunda linha'] },
      { parte: 'Verso', linhas: ['Terceira'] },
      { parte: 'Refrão', linhas: ['Coro'] },
    ]);
  });
  it('reparte por igual o que passa de quatro linhas', () => {
    expect(telasDaLetra('um\ndois\ntrês\nquatro\ncinco').map((t) => t.linhas.length)).toEqual([3, 2]);
    expect(telasDaLetra('a1\na2\na3\na4\na5\na6\na7\na8\na9').map((t) => t.linhas.length)).toEqual([3, 3, 3]);
  });
  it('repete a parte escrita de novo só com o nome', () => {
    const telas = telasDaLetra('[Refrão]\nCoro um\n\nCoro dois\n\n[Verso]\nVerso\n\n[Refrão]');
    expect(telas.map((t) => t.linhas[0])).toEqual(['Coro um', 'Coro dois', 'Verso', 'Coro um', 'Coro dois']);
  });
  it('linha só de acordes e parte instrumental não viram tela', () => {
    expect(telasDaLetra('[Introdução]\nG  C  D\n\n[Verso]\nLetra')).toEqual([{ parte: 'Verso', linhas: ['Letra'] }]);
  });
});

it('o culto abre cada música com o título, mesmo sem letra ou com a letra retirada', () => {
  const item = (ordem: number, titulo: string, versao: string) => ({ ordem, titulo, versao: { id: versao } }) as ItemRepertorio;
  const telas = telasDoCulto([item(1, 'Uma', 'a'), item(2, 'Outra', 'b'), item(3, 'Mais', 'c')],
    [{ versaoId: 'a', conteudo: 'Letra' }, { versaoId: 'b', conteudo: null }] as Letra[]);
  expect(telas.map((t) => [t.musica, t.abertura, t.linhas[0]])).toEqual([[1, true, 'Uma'], [1, false, 'Letra'], [2, true, 'Outra'], [3, true, 'Mais']]);
});

it('quem acompanha acha a tela certa mesmo com refrão repetido, e a fileira na folha', () => {
  const repertorio = [{ ordem: 1, titulo: 'Uma', versao: { id: 'a' } }] as ItemRepertorio[];
  const letras = [{ versaoId: 'a', conteudo: '[Refrão]\nG\nCoro\n\n[Verso]\nVerso\n\n[Refrão]\nA\nCoro\n\n[Refrão]' }] as Letra[];
  const telas = telasDoCulto(repertorio, letras);
  // Título, coro em sol, verso, coro em lá e a repetição do último coro.
  expect(fileirasDoCulto(repertorio, letras)).toEqual([[], [1], [4], [7], [7]]);
  expect(acharTela(telas, telas[3]!)).toBe(3);
  expect(acharTela(telas, { ...telas[3]!, indice: undefined })).toBe(1);
  expect(acharTela(telas, { ...telas[2]!, indice: 9 })).toBe(2);
  // Letra diferente da que este aparelho carregou: fica na música.
  expect(acharTela(telas, { ...telas[2]!, linhas: ['Mudou'] })).toBe(0);
});

it('versículo e aviso do roteiro entram entre as músicas sem mudar a conta de quem acompanha a cifra', () => {
  const repertorio = [{ ordem: 1, titulo: 'Uma', versao: { id: 'a' } }, { ordem: 2, titulo: 'Outra', versao: null }] as ItemRepertorio[];
  const letras = [{ versaoId: 'a', conteudo: 'Letra' }] as Letra[];
  const momentos = [
    { posicao: 9, titulo: 'Avisos', telao: 'Reunião na terça' }, { posicao: 0, titulo: 'Abertura', telao: 'Bem-vindos' },
    { posicao: 1, titulo: 'Oração', telao: null }, { posicao: 1, titulo: 'Leitura', telao: 'Parte um\n\nParte dois' },
  ];
  const telas = telasDoCulto(repertorio, letras, momentos);
  expect(telas.map((t) => [t.musica, t.linhas[0], t.indice])).toEqual([
    [0, 'Bem-vindos', undefined], [1, 'Uma', 0], [1, 'Letra', 1], [0, 'Parte um', undefined], [0, 'Parte dois', undefined], [2, 'Outra', 2], [0, 'Reunião na terça', undefined],
  ]);
  const semRoteiro = telasDoCulto(repertorio, letras);
  expect(telas.filter((t) => t.musica).map((t) => acharTela(semRoteiro, t))).toEqual([0, 1, 2]);
  expect(blocosDoCulto(telas).map((b) => [b.titulo, b.telas.map((t) => t.lugar)])).toEqual([['Abertura', [0]], ['Uma', [1, 2]], ['Leitura', [3, 4]], ['Outra', [5]], ['Avisos', [6]]]);
});

it('texto corrido quebra em linhas curtas, sem cortar palavra nem perder texto', () => {
  const texto = Array.from({ length: 60 }, (_, n) => `palavra${n}`).join(' ');
  const telas = telasDoTexto('Leitura', texto);
  expect(telas.every((t) => t.linhas.length <= 4 && t.linhas.every((l) => l.length <= 40))).toBe(true);
  expect(telas.flatMap((t) => t.linhas).join(' ')).toBe(texto);
  expect(telasDoTexto('Vazio', ' \n\n ')).toEqual([]);
  expect(telaDoAviso('  ')).toBeNull();
  expect(telaDoAviso(Array.from({ length: 12 }, (_, n) => n).join('\n'))!.linhas).toEqual(['0 1 2 3 4 5 6 7 8 9 10 11']);
});

it('todo fundo deixa a letra branca legível, até com cor clara da igreja', () => {
  const fundos = fundosDoTelao('#FFE066');
  expect(fundos.map((f) => f.id)).toContain('igreja');
  expect(fundos.every((f) => contraste(f.cor, '#FFFFFF') >= 10)).toBe(true);
  expect(fundosDoTelao(null).map((f) => f.id)).not.toContain('igreja');
});

it('a aparência vai junto com a tela; sem escolha, a tela fica igual', () => {
  const tela = telasDoTexto('Aviso', 'Olá')[0]!;
  expect(vestir(tela, { fundo: 'preto', maiusculas: false }, null)).toEqual(tela);
  expect(vestir(tela, { fundo: 'azul', maiusculas: true }, null)).toMatchObject({ fundo: expect.stringMatching(/^#[0-9A-F]{6}$/), maiusculas: true });
  expect(vestir(tela, { fundo: fundoDaImagem('abc'), maiusculas: false }, null)).toEqual({ ...tela, imagem: 'abc' });
  // Fundo da igreja escolhido e a igreja tirou a cor: volta ao preto.
  expect(vestir(tela, { fundo: 'igreja', maiusculas: false }, null)).toEqual(tela);
});

it('a letra cabe na tela e nunca fica pequena demais', () => {
  const linhas = Array.from({ length: 4 }, () => 'x'.repeat(40));
  const t = tamanhoDaLetra(linhas, 1920, 1080);
  expect(t * 40 * 0.56).toBeLessThanOrEqual(1920 * 0.91);
  expect(tamanhoDaLetra(['x'.repeat(400)], 1920, 1080)).toBe(65);
});

it('entende o teclado e o passador de slides', () => {
  expect(['PageDown', ' ', 'PageUp', 'b', 'Escape', 'q'].map(comandoDaTecla)).toEqual(['proxima', 'proxima', 'anterior', 'apagar', 'sair', null]);
});
