import { describe, expect, it } from 'vitest';
import { ordenarMembros, papeisQuePodeDar } from './papeis';

describe('papéis na igreja', () => {
  it('só administrador dá o papel de administrador', () => {
    expect(papeisQuePodeDar('lider')).not.toContain('admin');
    expect(papeisQuePodeDar('admin')).toContain('admin');
  });
  it('liderança aparece primeiro, depois em ordem alfabética', () => {
    const l = ordenarMembros([
      { nome: 'Zé', papel: 'musico' as const }, { nome: 'Ana', papel: 'musico' as const },
      { nome: 'Rui', papel: 'lider' as const }, { nome: 'Ítalo', papel: 'aluno' as const },
    ]);
    expect(l.map((m) => m.nome)).toEqual(['Rui', 'Ana', 'Ítalo', 'Zé']);
  });
});
