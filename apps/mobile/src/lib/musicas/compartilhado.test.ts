import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { linkCompartilhado } from './compartilhado';

it('acha o link onde o celular puser', () => {
  expect(linkCompartilhado({ linkCompartilhado: 'https://youtu.be/abc?si=1' })).toBe('https://youtu.be/abc?si=1');
  expect(linkCompartilhado({ nomeCompartilhado: 'Canção', textoCompartilhado: 'Ouça "Canção": https://open.spotify.com/track/1a2b.' })).toBe('https://open.spotify.com/track/1a2b');
});

it('sem link que preste, não inventa', () => {
  expect(linkCompartilhado({})).toBeNull();
  expect(linkCompartilhado({ textoCompartilhado: 'só um texto', linkCompartilhado: 'javascript:alert(1)' })).toBeNull();
  expect(linkCompartilhado({ textoCompartilhado: 'http://youtu.be/abc' })).toBeNull();
});

it('o manifesto do app manda para a tela com os mesmos nomes', () => {
  const m = JSON.parse(readFileSync(new URL('../../../public/app.webmanifest', import.meta.url), 'utf8'));
  expect(m.share_target.action).toBe('/musica-nova');
  expect(Object.values(m.share_target.params)).toEqual(['nomeCompartilhado', 'textoCompartilhado', 'linkCompartilhado']);
});
