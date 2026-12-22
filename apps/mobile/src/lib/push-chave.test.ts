import { describe, expect, it } from 'vitest';
import { chaveParaBytes, precisaTelaDeInicio } from './push-chave';

describe('chave do push', () => {
  it('converte base64url sem preenchimento', () => {
    expect([...chaveParaBytes('AQID_-8')]).toEqual([1, 2, 3, 255, 239]);
  });
  it('só pede a tela de início no iPhone fora do app instalado', () => {
    expect(precisaTelaDeInicio('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', false)).toBe(true);
    expect(precisaTelaDeInicio('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', true)).toBe(false);
    expect(precisaTelaDeInicio('Mozilla/5.0 (Linux; Android 14)', false)).toBe(false);
  });
});
