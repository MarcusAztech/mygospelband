import { describe, expect, it } from 'vitest';
import { iconeDoLink, prepararLink } from './links';

describe('links do ministério', () => {
  it('põe https quando falta e recusa o que não é https', () => {
    expect(prepararLink('  Pasta   das cifras ', 'drive.google.com/x')).toEqual({ titulo: 'Pasta das cifras', url: 'https://drive.google.com/x' });
    expect(prepararLink('Grupo', 'https://chat.whatsapp.com/AbC')?.url).toBe('https://chat.whatsapp.com/AbC');
    expect(prepararLink('Site', 'http://igreja.com')).toBeNull();
    expect(prepararLink('Mau', 'javascript:alert(1)')).toBeNull();
    expect(prepararLink('Sem ponto', 'localhost')).toBeNull();
    expect(prepararLink('A', 'https://a.com')).toBeNull();
  });
  it('escolhe o ícone pelo endereço', () => {
    expect(iconeDoLink('https://chat.whatsapp.com/x')).toBe('💬');
    expect(iconeDoLink('https://open.spotify.com/playlist/x')).toBe('🎧');
    expect(iconeDoLink('https://youtu.be/x')).toBe('▶️');
    expect(iconeDoLink('https://drive.google.com/x')).toBe('📁');
    expect(iconeDoLink('https://www.cifraclub.com.br/x')).toBe('🎸');
    expect(iconeDoLink('https://falsowhatsapp.com/x')).toBe('🔗');
  });
});
