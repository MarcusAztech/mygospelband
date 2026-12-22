import { describe, expect, it } from 'vitest';
import { faltaApresentar } from './apresentacao';

const email = 'joao.silva22@exemplo.com';

describe('apresentação de quem acabou de entrar', () => {
  it('pergunta enquanto o nome é o começo do e-mail', () => {
    expect(faltaApresentar({ nome: 'joao.silva22', email }, [])).toBe(true);
  });

  it('não pergunta a quem já disse o nome ou o que toca', () => {
    expect(faltaApresentar({ nome: 'João Silva', email }, [])).toBe(false);
    expect(faltaApresentar({ nome: 'joao.silva22', email }, ['violao'])).toBe(false);
  });
});
