import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { marcada, mudancas, quantasMudaram, trocar } from './momentos';

const musica = (id: string, temas: string[]) => ({ id, temas }) as unknown as Musica;

describe('marcar momentos', () => {
  const a = musica('a', ['ceia']);
  const b = musica('b', []);

  it('junta o que pôr e o que tirar em cada momento', () => {
    let m = trocar(a, 'ceia', {});
    m = trocar(b, 'ceia', m);
    m = trocar(b, 'natal', m);
    expect([marcada(a, 'ceia', m), marcada(b, 'ceia', m), marcada(a, 'natal', m)]).toEqual([false, true, false]);
    expect(mudancas(m)).toEqual([{ tema: 'ceia', por: ['b'], tirar: ['a'] }, { tema: 'natal', por: ['b'], tirar: [] }]);
    expect(quantasMudaram(m)).toBe(2);
  });

  it('tocar duas vezes não deixa mudança', () => {
    const m = trocar(a, 'ceia', trocar(a, 'ceia', {}));
    expect([marcada(a, 'ceia', m), mudancas(m), quantasMudaram(m)]).toEqual([true, [], 0]);
  });
});
