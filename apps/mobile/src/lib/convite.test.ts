import { describe, expect, it } from 'vitest';
import { linkDoConvite, mensagemDoConvite } from './convite';

describe('convite por link', () => {
  it('monta o endereço sem barra dobrada e com o código em maiúsculas', () => {
    expect(linkDoConvite('https://mygospelband.aztech.dev.br/', ' ab12cd ')).toBe('https://mygospelband.aztech.dev.br/convite/AB12CD');
    expect(linkDoConvite('', 'X9Y8')).toBe('/convite/X9Y8');
  });

  it('a mensagem traz a igreja, o link, o código e o vencimento no horário de Brasília', () => {
    const texto = mensagemDoConvite('Igreja Cen', 'AB12CD', 'https://x/convite/AB12CD', '2026-12-29T02:00:00.000Z');
    expect(texto).toContain('Igreja Cen');
    expect(texto).toContain('https://x/convite/AB12CD');
    expect(texto).toContain('código AB12CD');
    expect(texto).toContain('vale até 28/12');
  });
});
