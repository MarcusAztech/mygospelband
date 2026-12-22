import { describe, expect, it } from 'vitest';
import { contraste, paleta, type Modo } from './cor';

const MODOS: Modo[] = ['claro', 'escuro'];

describe('contraste das cores de certo e errado', () => {
  it.each(MODOS)('no tema %s, o que se escreve em cima de certo e de alerta dá para ler', (modo) => {
    const p = paleta(modo, '#4B42DB');
    expect(contraste(p.sobreCerto, p.certo)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(p.sobreAlerta, p.alerta)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(MODOS)('no tema %s, certo, alerta e texto suave dão para ler no cartão e no fundo', (modo) => {
    const p = paleta(modo, '#4B42DB');
    for (const fundo of [p.cartao, p.fundo]) {
      for (const cor of [p.certo, p.alerta, p.textoSuave]) expect(contraste(cor, fundo)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
