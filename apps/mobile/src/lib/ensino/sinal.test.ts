import { describe, expect, it } from 'vitest';
import { estadoDaNota, rotuloComEstado, rotuloDoMedidor, SINAL_NOTA } from './sinal';

describe('estado da nota no teclado e no braço', () => {
  const ex = { alvo: [60, 64], acertadas: [60], errada: 62 };

  it('separa acertada, errada, pedida e livre', () => {
    expect([60, 62, 64, 65].map((n) => estadoDaNota(n, ex))).toEqual(['certa', 'errada', 'pedida', null]);
  });

  it('errar vale mais que ter acertado antes', () => {
    expect(estadoDaNota(60, { ...ex, errada: 60 })).toBe('errada');
  });

  it('cada estado tem um sinal diferente, para quem não distingue as cores', () => {
    const sinais = Object.values(SINAL_NOTA);
    expect(sinais.every(Boolean)).toBe(true);
    expect(new Set(sinais).size).toBe(sinais.length);
  });

  it('o leitor de tela diz o estado', () => {
    expect(rotuloComEstado('Dó', 'pedida')).toBe('Dó, tocar agora');
    expect(rotuloComEstado('Dó', 'certa')).toBe('Dó, certa');
    expect(rotuloComEstado('Ré', 'errada')).toBe('Ré, errada');
    expect(rotuloComEstado('Mi', null)).toBe('Mi');
  });
});

describe('rótulo do afinador', () => {
  it('diz em palavras o que o ponteiro mostra', () => {
    expect(rotuloDoMedidor(null, 5)).toBe('Sem som');
    expect(rotuloDoMedidor(-4, 5)).toBe('Afinada');
    expect(rotuloDoMedidor(-23.4, 5)).toBe('Baixa, 23 cents');
    expect(rotuloDoMedidor(12, 5)).toBe('Alta, 12 cents');
  });
});
