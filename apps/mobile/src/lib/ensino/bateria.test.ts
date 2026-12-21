import { describe, expect, it } from 'vitest';
import { pecaDaTecla, pecaDoMidi } from './bateria';

describe('peças da bateria', () => {
  it('lê as notas do padrão General MIDI, com as variações de cada peça', () => {
    expect([35, 36].map(pecaDoMidi)).toEqual(['bumbo', 'bumbo']);
    expect([37, 38, 40].map(pecaDoMidi)).toEqual(['caixa', 'caixa', 'caixa']);
    expect([42, 44, 46].map(pecaDoMidi)).toEqual(['chimbal', 'chimbal', 'chimbal']);
    expect([49, 51, 57].map(pecaDoMidi)).toEqual(['prato', 'prato', 'prato']);
  });
  it('nota sem peça na aula é ignorada', () => {
    expect(pecaDoMidi(45)).toBeNull();
  });
  it('teclas do computador, maiúsculas ou não', () => {
    expect(['f', 'J', 'k', 'l', 'q'].map(pecaDaTecla)).toEqual(['bumbo', 'caixa', 'chimbal', 'prato', null]);
  });
});
