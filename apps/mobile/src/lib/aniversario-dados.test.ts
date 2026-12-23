import { describe, expect, it } from 'vitest';
import { juntarNomes, mensagemDeParabens, montarAniversario, parabensNaConversa } from './aniversario-dados';

describe('aniversário', () => {
  it('junta nomes em português', () => {
    expect(juntarNomes(['Ana'])).toBe('Ana');
    expect(juntarNomes(['Ana', 'Bia'])).toBe('Ana e Bia');
    expect(juntarNomes(['Ana', 'Bia', 'Caio'])).toBe('Ana, Bia e Caio');
  });
  it('parabéns usa o primeiro nome e o plural certo', () => {
    expect(mensagemDeParabens(['Ana Souza'])).toBe('🎂 Hoje é aniversário de Ana! Parabéns, que Deus abençoe muito a sua vida. 🎉');
    expect(mensagemDeParabens(['Ana Souza', 'Bia Lima'])).toContain('de Ana e Bia! Parabéns, que Deus abençoe muito a vida de vocês.');
  });
  it('monta MM-DD só com data que existe', () => {
    expect(montarAniversario('12', 3)).toBe('03-12');
    expect(montarAniversario('29', 2)).toBe('02-29');
    expect(montarAniversario('30', 2)).toBeNull();
    expect(montarAniversario('', 3)).toBeNull();
    expect(montarAniversario('5', null)).toBeNull();
    expect(montarAniversario('1.5', 3)).toBeNull();
  });

  it('parabéns na conversa chama cada pessoa por @nome', () => {
    expect(parabensNaConversa(['Ana Souza', 'Bia Lima'], [], 'Banda')).toBe('🎂 Parabéns, @Ana e @Bia! Feliz aniversário, que Deus abençoe muito.');
    expect(parabensNaConversa([], [{ nome: 'Caio Reis', anos: 1 }], 'Banda da noite')).toBe('🎉 @Caio, hoje faz 1 ano que você serve em Banda da noite. Obrigado!');
    expect(parabensNaConversa(['Ana'], [{ nome: 'Caio', anos: 3 }], 'Banda').split('\n')).toHaveLength(2);
    expect(parabensNaConversa([], [], 'Banda')).toBe('');
  });
});
