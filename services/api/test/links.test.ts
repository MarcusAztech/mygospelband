import { servicoDoLink } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { lerLink, separarTitulo } from '../src/servicos/links.js';

describe('links de música', () => {
  it('reconhece o serviço pelo endereço e recusa o que não é https', () => {
    expect(servicoDoLink('https://www.cifraclub.com.br/harpa-crista/porque-ele-vive/')).toBe('cifraclub');
    expect(servicoDoLink('https://open.spotify.com/track/abc')).toBe('spotify');
    expect(servicoDoLink('https://music.youtube.com/watch?v=abc')).toBe('youtube_music');
    expect(servicoDoLink('https://youtu.be/abc')).toBe('youtube');
    expect(servicoDoLink('https://youtube.com.golpe.com/x')).toBe('outro');
    expect(servicoDoLink('javascript:alert(1)')).toBeNull();
    expect(servicoDoLink('http://youtube.com/x')).toBeNull();
  });

  it('lê o Cifra Club pelo endereço, sem abrir a página', async () => {
    const r = await lerLink('https://www.cifraclub.com.br/harpa-crista/porque-ele-vive/', () => { throw new Error('não devia buscar'); });
    expect(r).toMatchObject({ servico: 'cifraclub', titulo: 'Porque Ele Vive', interprete: 'Harpa Crista' });
  });

  it('busca o YouTube Music pelo oEmbed do YouTube', async () => {
    let pedido = '';
    const r = await lerLink('https://music.youtube.com/watch?v=abc', async (url) => {
      pedido = url;
      return { ok: true, json: async () => ({ title: 'Porque Ele Vive', author_name: 'Cantor Tal - Topic' }) };
    });
    expect(pedido).toBe(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=abc')}`);
    expect(r).toMatchObject({ servico: 'youtube_music', titulo: 'Porque Ele Vive', interprete: 'Cantor Tal' });
  });

  it('serviço fora do ar não impede o cadastro', async () => {
    const r = await lerLink('https://youtu.be/abc', async () => { throw new Error('sem rede'); });
    expect(r).toMatchObject({ servico: 'youtube', titulo: null });
  });

  it.each([
    ['Banda Tal - Grande Amor (Ao Vivo)', 'Banda Tal', { titulo: 'Grande Amor', interprete: 'Banda Tal', versao: 'Ao vivo' }],
    ['Grande Amor - Banda Tal', 'Banda Tal', { titulo: 'Grande Amor', interprete: 'Banda Tal', versao: null }],
    ['Banda Tal - Grande Amor [Clipe Oficial]', 'Gravadora', { titulo: 'Grande Amor', interprete: 'Banda Tal', versao: null }],
    ['Está Feito (Tetelestai) | Banda Tal', 'Banda Tal Oficial', { titulo: 'Está Feito (Tetelestai)', interprete: 'Banda Tal', versao: null }],
    ['Grande Amor - Ao Vivo', 'Banda Tal', { titulo: 'Grande Amor', interprete: 'Banda Tal', versao: 'Ao vivo' }],
  ])('separa "%s"', (bruto, canal, esperado) => {
    expect(separarTitulo(bruto, canal)).toEqual(esperado);
  });
});
