import { describe, expect, it } from 'vitest';
import { consulta, voltaParaMusica } from './musica-pedida';

describe('endereço do treino que começa por uma música', () => {
  it('leva só o que foi dito', () => {
    expect(consulta({})).toBe('');
    expect(consulta({ nivel: undefined, musicaId: 'm' })).toBe('?musicaId=m');
    expect(consulta({ nivel: 2, musicaId: 'm', cultoId: 'c' })).toBe('?nivel=2&musicaId=m&cultoId=c');
  });
});

describe('volta do treino rápido para a música', () => {
  const vindo = { musicaId: 'm', cultoId: 'c', igrejaId: 'i', instrumento: 'baixo', titulo: 'Rio Manso' };
  it('leva para o treino da mesma música, no mesmo culto e instrumento', () => {
    expect(voltaParaMusica(vindo)).toEqual({ titulo: 'Rio Manso', rota: { pathname: '/treino/[id]', params: { id: 'm', cultoId: 'c', igrejaId: 'i', instrumento: 'baixo' } } });
  });
  it('quem não veio de uma música não tem para onde voltar', () => {
    expect(voltaParaMusica({})).toBeNull();
    expect(voltaParaMusica({ ...vindo, igrejaId: undefined })).toBeNull();
    expect(voltaParaMusica({ ...vindo, titulo: undefined })).toBeNull();
  });
});
