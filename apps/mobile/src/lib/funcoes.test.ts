import { describe, expect, it } from 'vitest';
import { funcaoLivre } from './funcoes';

describe('função escrita à mão', () => {
  it('limpa espaços e põe a primeira letra maiúscula', () => {
    expect(funcaoLivre('  back   vocal ')).toBe('Back vocal');
    expect(funcaoLivre('sax')).toBe('Sax');
    expect(funcaoLivre('   ')).toBe('');
    expect(funcaoLivre('x'.repeat(80))).toHaveLength(60);
  });
});
