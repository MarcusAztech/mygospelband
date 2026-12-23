import { linhasDoRepertorio, type Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { casarLista } from './colar-repertorio';
import { completarPelaLista } from './completar-pela-lista';
import { filtrarMusicas } from './dados';
import { numeroComHinario, numeroNoHinario, numeroProcurado, textoHinario } from './hinario';
import { comHinos, lerListaColada, musicaDaLinha, situacoes } from './lista-colada';

const musica = (titulo: string, origemDeclarada = 'teste'): Musica => ({
  id: titulo, titulo, autores: [], camada: 'nosso', tomOriginal: null, bpm: null, temas: [], origemDeclarada, versoes: [],
});
const hino = (titulo: string, n: number) => musica(titulo, `Domínio público. Cantor Cristão nº ${n}, conferido em hymnary.org/hymn/CC1971/${n}`);
const lista = [hino('Canto do Vale', 15), hino('Porto Seguro', 150), musica('Salmo 15'), musica('Rio Calmo')];

describe('hino pelo número', () => {
  it('lê o número da origem e não inventa quando ele não está lá', () => {
    expect(numeroNoHinario(lista[0]!)).toBe(15);
    expect(textoHinario(lista[1]!)).toBe('Cantor Cristão nº 150');
    expect(numeroNoHinario(lista[2]!)).toBeNull();
  });

  it('a mensagem da banda leva o número, e a lista colada de volta acha o hino', () => {
    const linhas = linhasDoRepertorio([{ musicaId: 'x', titulo: 'Canto do Vale', tom: 'G', ordem: 1, versao: null, hino: 15 }, { musicaId: 'y', titulo: 'Rio Calmo', tom: null, ordem: 2, versao: null }]);
    expect(linhas).toEqual(['1. Canto do Vale (G) · Cantor Cristão nº 15', '2. Rio Calmo']);
    expect(casarLista(linhas.join('\n'), lista).map((l) => [l.opcoes[0]!.titulo, l.tom])).toEqual([['Canto do Vale', 'G'], ['Rio Calmo', null]]);
  });

  it('entende os jeitos de escrever, e só com o nome do hinário fora da busca', () => {
    for (const t of ['CC 15', 'cc15', 'C.C. 15', 'Cantor Cristão nº 15', 'hino CC 15']) expect(numeroComHinario(t)).toBe(15);
    for (const t of ['15', 'hino 15', 'Harpa 15', 'CC 1500', 'CC']) expect(numeroComHinario(t)).toBeNull();
    for (const t of ['15', 'hino 15', 'nº 15', 'cc 15']) expect(numeroProcurado(t)).toBe(15);
    for (const t of ['harpa 15', 'salmo 15', '', '0']) expect(numeroProcurado(t)).toBeNull();
  });

  it('a busca pelo número acha o hino certo, sem perder quem tem o número no nome', () => {
    expect(filtrarMusicas(lista, 'CC 15').map((m) => m.titulo)).toEqual(['Canto do Vale']);
    expect(filtrarMusicas(lista, '15').map((m) => m.titulo)).toEqual(['Canto do Vale', 'Salmo 15']);
  });

  it('a lista do grupo casa pelo número; se o nome é de outra música, vale o nome', () => {
    const curto = (t: string) => casarLista(t, lista).map((l) => [l.opcoes[0]?.titulo ?? null, l.certa, l.tom]);
    expect(curto('1. CC 15 (G)\n2. Rio Calmo')).toEqual([['Canto do Vale', true, 'G'], ['Rio Calmo', true, null]]);
    expect(curto('CC 150 - Porto Seguro')).toEqual([['Porto Seguro', true, null]]);
    expect(curto('Porto Seguro - CC 150')).toEqual([['Porto Seguro', true, null]]);
    expect(curto('CC 15 - Rio Calmo')).toEqual([['Rio Calmo', true, null]]);
    expect(curto('CC 99')).toEqual([[null, false, null]]);
  });

  it('no cadastro pela lista, o hino do catálogo não entra de novo e ganha o tom da igreja', () => {
    const linhas = comHinos(lerListaColada('CC 15 - G\nCC 150 - Porto Seguro, meu Senhor\nCC 99 - Outro Canto - D\nRio Calmo - Banda'), lista);
    expect(linhas.map((l) => [l.titulo, l.interprete, l.tom])).toEqual([['Canto do Vale', '', 'G'], ['Porto Seguro', '', null], ['Outro Canto', '', 'D'], ['Rio Calmo', 'Banda', null]]);
    expect(situacoes(linhas, lista.map((m) => m.titulo))).toEqual(['ja tem', 'ja tem', 'nova', 'ja tem']);
    expect(completarPelaLista(linhas, lista)[0]).toMatchObject({ musica: { titulo: 'Canto do Vale' }, oQue: ['tom G'] });
    const nova = musicaDaLinha(linhas[2]!, '');
    expect(nova).toMatchObject({ titulo: 'Outro Canto', origemDeclarada: 'Cantor Cristão nº 99', versao: { nome: 'Original', tom: 'D' } });
    expect(numeroNoHinario(nova)).toBe(99);
  });
});
