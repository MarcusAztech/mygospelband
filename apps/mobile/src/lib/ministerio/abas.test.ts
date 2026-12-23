import { describe, expect, it } from 'vitest';
import { abaInicial, abasDoMinisterio, pendenciasDasAbas } from './abas';

describe('abas da página do ministério', () => {
  it('"Cuidar" só para a liderança', () => {
    expect(abasDoMinisterio(false).map((a) => a.aba)).toEqual(['escalas', 'pessoas', 'juntos', 'recursos']);
    expect(abasDoMinisterio(true).map((a) => a.aba)).toContain('cuidar');
  });
  it('abre na aba do link, ou em escalas', () => {
    expect(abaInicial('juntos', false)).toBe('juntos');
    expect(abaInicial('cuidar', false)).toBe('escalas');
    expect(abaInicial('cuidar', true)).toBe('cuidar');
    expect(abaInicial(undefined, true)).toBe('escalas');
    expect(abaInicial('xyz', true)).toBe('escalas');
  });
});

describe('números nas abas', () => {
  it('soma o que pede atenção em "Juntos" e mostra os equipamentos com problema', () => {
    expect(pendenciasDasAbas({ sugestoesNaoLidas: 2, pedidosSemOracao: 1, enquetesSemVoto: 1, equipamentosComProblema: 3 })).toEqual({ juntos: 4, recursos: 3 });
    expect(pendenciasDasAbas({})).toEqual({});
  });
});

describe('pendenciasDasAbas com compras', () => {
  it('soma pedidos de compra esperando na aba Recursos', () => {
    expect(pendenciasDasAbas({ equipamentosComProblema: 1, comprasEsperando: 2 })).toEqual({ recursos: 3 });
    expect(pendenciasDasAbas({ comprasEsperando: 0 })).toEqual({});
  });
});
