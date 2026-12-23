import type { Letra, Musica, VersaoMusica } from '@mgb/contratos';
import { expect, it, vi } from 'vitest';
import { cifrasDoArquivo, destinos, guardarCifra, type PortaCifras } from './cifras-lote';

const versao = (id: string, interprete: string | null, principal = false, daIgreja = true) => ({ id, nome: 'x', interprete, principal, daIgreja }) as VersaoMusica;
const musica = (id: string, titulo: string, versoes: VersaoMusica[], camada = 'igreja') => ({ id, titulo, versoes, camada }) as Musica;
const cifra = (titulo: string, artista = '') => cifrasDoArquivo('a.cho', `{title: ${titulo}}\n${artista && `{artist: ${artista}}\n`}{key: G}\n[G]Linha`)[0]!;
const ORIGEM = { origem: 'licenca' as const, detalhe: 'Licença 123', texto: 'Licença da igreja: Licença 123' };

it('lê os dados do arquivo e usa o nome dele quando falta o título', () => {
  expect(cifrasDoArquivo('x.cho', '{t: Um}\n{artist: Banda}\n{composer: Ana}\n{lyricist: Ana}\n{tempo: 72 bpm}\n{time: 6/8}\n[C]la'))
    .toEqual([{ titulo: 'Um', interprete: 'Banda', autores: ['Ana'], bpm: 72, compasso: '6/8', tom: null, tomPelosAcordes: false, capotraste: null, conteudo: '[C]la' }]);
  expect(cifrasDoArquivo('Minha_canção.v2.txt', 'G\nla').map((c) => c.titulo)).toEqual(['Minha canção.v2']);
  expect(cifrasDoArquivo('livro.cho', '{t: Um}\n[C]la\n{new_song}\n{t: Dois}\n[D]la\n{ns}\n[E]la').map((c) => c.titulo)).toEqual(['Um', 'Dois', 'livro 3']);
  expect(cifrasDoArquivo('a.txt', 'G  D  Em  C  G\nla la la').map((c) => [c.tom, c.tomPelosAcordes])).toEqual([['G', true]]);
  expect(cifrasDoArquivo('vazio.cho', '{t: Só o título}')).toEqual([]);
});

it('acha a versão certa e nunca põe a cifra na de outro artista', () => {
  const lista = [
    musica('publica', 'Canção Um', [versao('ref', null, true, false)], 'oficial'),
    musica('m1', 'Cancao um', [versao('v1', 'Banda A', true), versao('v2', 'Banda B')]),
    musica('m2', 'Só pública', [versao('r2', 'Banda A', true, false)], 'comunidade'),
  ];
  const d = destinos([cifra('Canção Um'), cifra('canção um', 'banda b'), cifra('Canção Um', 'Banda C'), cifra('Só pública'), cifra('Nova'), cifra('nova'),
    { ...cifra('Livro'), conteudo: 'a'.repeat(20_001) }], lista);
  expect(d.map((x) => [x.tipo, 'versao' in x ? x.versao.id : 'musica' in x ? x.musica.id : null]))
    .toEqual([['versao', 'v1'], ['versao', 'v2'], ['outra versao', 'm1'], ['outra versao', 'm2'], ['nova', null], ['repetida', null], ['grande', null]]);
});

it('com a música cadastrada duas vezes, escolhe a que tem versão', () => {
  const lista = [musica('vazia', 'Um', []), musica('m1', 'Um', [versao('v1', null, true)])];
  expect(destinos([cifra('Um')], lista)[0]).toMatchObject({ tipo: 'versao', musica: { id: 'm1' } });
});

it('a letra do Holyrics entra na versão que a igreja já tem, mesmo com outro artista escrito', () => {
  const lista = [musica('m1', 'Um', [versao('v1', null, true), versao('v2', 'Banda B')])];
  const daProjecao = (artista: string) => ({ ...cifra('Um', artista), soLetra: true });
  expect([destinos([daProjecao('Banda C')], lista), destinos([daProjecao('Banda B')], lista)].map(([d]) => d!.tipo === 'versao' && d!.versao.id)).toEqual(['v1', 'v2']);
});

function porta(letra: Letra | null = null) {
  return {
    criarMusica: vi.fn(async () => musica('nova', 'Nova', [versao('vn', null, true)])),
    criarVersao: vi.fn(async () => musica('m1', 'Um', [versao('v1', 'Banda A', true), versao('v9', 'Banda C')])),
    letra: vi.fn(async () => letra), salvarLetra: vi.fn(async () => undefined),
  } satisfies PortaCifras;
}

it('cria o que falta e salva a letra na versão nova', async () => {
  const p = porta();
  expect(await guardarCifra(p, cifra('Nova'), { tipo: 'nova' }, ORIGEM)).toMatchObject({ jaTinha: false, musica: { id: 'nova' } });
  expect(p.salvarLetra).toHaveBeenLastCalledWith('nova', 'vn', { conteudo: '[G]Linha', tom: 'G', origem: 'licenca', detalheOrigem: 'Licença 123', declaro: true });
  await guardarCifra(p, cifra('Um', 'Banda C'), { tipo: 'outra versao', musica: musica('m1', 'Um', [versao('v1', 'Banda A', true)]) }, ORIGEM);
  expect(p.salvarLetra).toHaveBeenLastCalledWith('m1', 'v9', expect.anything());
});

it('a música nova já entra com o mapa das partes', async () => {
  const p = porta();
  await guardarCifra(p, cifrasDoArquivo('a.cho', '{t: Nova}\n{c: Verso}\n[G]la\n{soc}\n[C]la\n{eoc}')[0]!, { tipo: 'nova' }, ORIGEM);
  expect(p.criarMusica).toHaveBeenLastCalledWith(expect.objectContaining({ versao: expect.objectContaining({ mapa: [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 1 }] }) }));
});

it('não troca a cifra que a igreja já tem', async () => {
  const p = porta({ versaoId: 'v1', conteudo: '[C]Linha' } as Letra);
  const m = musica('m1', 'Um', [versao('v1', null, true)]);
  expect(await guardarCifra(p, cifra('Um'), { tipo: 'versao', musica: m, versao: m.versoes[0]! }, ORIGEM)).toMatchObject({ jaTinha: true });
  expect(p.salvarLetra).not.toHaveBeenCalled();
});

it('a cifra entra no lugar da letra sem acordes, e nunca o contrário', async () => {
  const m = musica('m1', 'Um', [versao('v1', null, true)]);
  const guardar = async (atual: string | null, c = cifra('Um')) => {
    const p = porta({ versaoId: 'v1', conteudo: atual } as Letra);
    return (await guardarCifra(p, c, { tipo: 'versao', musica: m, versao: m.versoes[0]! }, ORIGEM)).jaTinha;
  };
  expect([await guardar('[Verso]\nLinha'), await guardar(null), await guardar('Linha', { ...cifra('Um'), conteudo: 'Outra' })]).toEqual([false, true, true]);
});
