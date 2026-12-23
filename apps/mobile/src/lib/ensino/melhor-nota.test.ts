import { describe, expect, it } from 'vitest';
import { comparaComMelhor, jaFezEstaAula } from './melhor-nota';

const feita = (melhorNota: number, tentativas = 1, concluida = melhorNota >= 70) => ({ aulaId: 'baixo-1-1', melhorNota, tentativas, concluida });

describe('melhor nota da aula', () => {
  it('na abertura, conta quantas vezes e a melhor nota', () => {
    expect(jaFezEstaAula(undefined)).toBeNull();
    expect(jaFezEstaAula(feita(62))).toBe('Você já fez esta aula uma vez, com nota 62. Falta chegar a 70.');
    expect(jaFezEstaAula(feita(85, 3))).toBe('Você já fez esta aula 3 vezes. A melhor nota foi 85.');
    expect(jaFezEstaAula(feita(100, 2))).toBe('Você já fez esta aula 2 vezes. A melhor nota foi 100.');
  });

  it('no resultado, diz se melhorou', () => {
    expect(comparaComMelhor(undefined, 80)).toBeNull();
    expect(comparaComMelhor(62, 85)).toBe('Sua melhor nota aqui era 62. Subiu 23.');
    expect(comparaComMelhor(84, 85)).toBe('Sua melhor nota aqui era 84. Subiu 1.');
    expect(comparaComMelhor(85, 85)).toBe('Igual à sua melhor nota aqui.');
    expect(comparaComMelhor(90, 72)).toBe('Sua melhor nota aqui continua 90.');
  });
});
