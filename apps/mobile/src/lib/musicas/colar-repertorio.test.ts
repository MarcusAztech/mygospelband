import type { Musica, VersaoMusica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { casarLista, linksDesconhecidos, versaoDoArtista } from './colar-repertorio';
import { chaveDoLink } from './links-iguais';

const versao = (nome: string, interprete: string | null): VersaoMusica => ({
  id: nome, nome, interprete, tom: null, bpm: null, compasso: null, duracaoSegundos: null, links: [], mapa: [], observacoes: null, principal: false, daIgreja: true,
});
const musica = (titulo: string, extra: Partial<Musica> = {}): Musica => ({
  id: titulo, titulo, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'teste', versoes: [], ...extra,
});
const lista = ['Canção da Manhã', 'Canção da Manhã Clara', 'Porto Seguro', 'Luz do Vale', 'Rio Calmo'].map((t) => musica(t));
const curto = (texto: string, musicas = lista) => casarLista(texto, musicas).map((l) => [l.certa ? l.opcoes[0]!.titulo : l.opcoes.map((m) => m.titulo), l.tom]);

describe('colar o repertório', () => {
  it('reconhece a música pelo link, sozinho ou depois de outro nome, e já escolhe a versão', () => {
    const v = { ...versao('Ao vivo', 'Banda'), links: [{ servico: 'youtube' as const, url: 'https://www.youtube.com/watch?v=abcdefghijk' }] };
    const musicas = [...lista, musica('Farol', { versoes: [versao('Original', null), v] })];
    const texto = '1. https://youtu.be/abcdefghijk?si=xyz\n2. Porto Seguro - G\n3. https://youtu.be/zzzzzzzzzzz';
    expect(casarLista(texto, musicas).map((l) => [l.opcoes[0]!.titulo, l.certa, l.versaoId])).toEqual([['Farol', true, 'Ao vivo'], ['Porto Seguro', true, null]]);
    expect(linksDesconhecidos(texto, musicas)).toEqual(['https://youtu.be/zzzzzzzzzzz']);
    expect(casarLista('Aquela nova (A) https://youtu.be/abcdefghijk', musicas)[0]).toMatchObject({ tom: 'A', certa: true, versaoId: 'Ao vivo' });
  });

  it('compara links do mesmo lugar escritos de jeitos diferentes', () => {
    expect(chaveDoLink('https://open.spotify.com/intl-pt/track/1a2b?si=9')).toBe(chaveDoLink('https://open.spotify.com/track/1a2b'));
    expect(chaveDoLink('https://www.cifraclub.com.br/banda/cancao/#tom=2')).toBe(chaveDoLink('https://cifraclub.com.br/banda/cancao'));
    expect(chaveDoLink('https://exemplo.com/a/b')).toBeNull();
  });

  it('acha sem ligar para acento, maiúscula, pontuação e "(Ao vivo)", e lê o tom', () => {
    expect(curto('porto seguro! - G\nLUZ DO VALE (Ao Vivo)\nRio Calmo (F#m)')).toEqual([['Porto Seguro', 'G'], ['Luz do Vale', null], ['Rio Calmo', 'F#m']]);
  });

  it('aceita erro pequeno de digitação e pergunta quando há dúvida', () => {
    expect(curto('Porto Segurp')).toEqual([['Porto Seguro', null]]);
    expect(curto('Rio Calmo Demais')).toEqual([[['Rio Calmo'], null]]);
    expect(curto('Canção da Manhã')).toEqual([['Canção da Manhã', null]]);
  });

  it('não inventa: nome desconhecido fica sem opção', () => {
    expect(curto('Outra Coisa Qualquer')).toEqual([[[], null]]);
  });

  it('lê a mensagem do próprio app sem confundir escala, versão e link com música', () => {
    const texto = ['*Domingo, 27 de dezembro, 19:00*', '📍 Igreja', '', '*Escala*', '✅ Ana: Voz', '', '*Repertório*',
      '1. Porto Seguro (G) · Ana canta', '    Ao vivo · Banda', '    ▶ https://youtu.be/abc', '2. Rio Calmo', '    📝 só voz', '', 'Detalhes, cifras e confirmação: https://exemplo.com'].join('\n');
    expect(curto(texto)).toEqual([['Porto Seguro', 'G'], ['Rio Calmo', null]]);
  });

  it('guarda a linha sem número quando ela é o nome exato de uma música', () => {
    expect(curto('Domingo\n1. Porto Seguro\nLuz do Vale\n2. Rio Calmo').map(([t]) => t)).toEqual(['Porto Seguro', 'Luz do Vale', 'Rio Calmo']);
  });

  it('entende o artista antes do nome e acha a versão dele', () => {
    const m = musica('Porto Seguro', { versoes: [versao('Original', null), versao('Ao vivo', 'Banda Tál')] });
    const [l] = casarLista('Banda Tal - Porto Seguro - D', [m]);
    expect(l).toMatchObject({ titulo: 'Porto Seguro', interprete: 'Banda Tal', tom: 'D', certa: true });
    expect(versaoDoArtista(m, l!.interprete)?.nome).toBe('Ao vivo');
    expect(versaoDoArtista(m, '')).toBeNull();
    expect(versaoDoArtista(m, 'Outra')).toBeNull();
  });

  it('com o mesmo nome, a da igreja vem antes da pública', () => {
    const [l] = casarLista('Porto Seguro', [musica('Porto Seguro', { id: 'publica', camada: 'comunidade' }), musica('Porto Seguro', { id: 'nossa' })]);
    expect(l!.opcoes.map((m) => m.id)).toEqual(['nossa', 'publica']);
    expect(l!.certa).toBe(true);
  });
});
