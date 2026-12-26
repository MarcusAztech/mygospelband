import { describe, expect, it } from 'vitest';
import { passoDaEntrada } from './entrada';

describe('ordem da entrada', () => {
  it('sem conta, tudo leva ao login', () => {
    for (const rota of [[], ['(abas)'], ['(abas)', 'escola'], ['nivelamento'], ['aula', '[id]']]) {
      expect(passoDaEntrada({ rota, logado: false, entradaFeita: false })).toBe('login');
    }
  });

  it('o login, o convite e as páginas exigidas pelas lojas abrem sem conta', () => {
    for (const rota of [['entrar'], ['convite', '[codigo]'], ['direitos'], ['aparencia'], ['excluir-conta']]) {
      expect(passoDaEntrada({ rota, logado: false, entradaFeita: false })).toBe('seguir');
    }
  });

  it('no primeiro acesso, a tela Hoje leva ao nivelamento', () => {
    expect(passoDaEntrada({ rota: ['(abas)'], logado: true, entradaFeita: false })).toBe('perguntar-nivel');
    expect(passoDaEntrada({ rota: ['(abas)'], logado: true, entradaFeita: true })).toBe('seguir');
    expect(passoDaEntrada({ rota: ['culto', '[id]'], logado: true, entradaFeita: false })).toBe('seguir');
  });
});
