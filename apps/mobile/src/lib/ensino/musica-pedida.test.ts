import { describe, expect, it } from 'vitest';
import { consulta } from './musica-pedida';

describe('endereço do treino que começa por uma música', () => {
  it('leva só o que foi dito', () => {
    expect(consulta({})).toBe('');
    expect(consulta({ nivel: undefined, musicaId: 'm' })).toBe('?musicaId=m');
    expect(consulta({ nivel: 2, musicaId: 'm', cultoId: 'c' })).toBe('?nivel=2&musicaId=m&cultoId=c');
  });
});
