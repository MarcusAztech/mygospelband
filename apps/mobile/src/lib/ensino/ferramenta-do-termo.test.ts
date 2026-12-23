import { describe, expect, it } from 'vitest';
import { ferramentaDoTermo } from './ferramenta-do-termo';

describe('da palavra para a ferramenta', () => {
  it('a palavra que dá para experimentar no app leva à ferramenta dela', () => {
    expect(ferramentaDoTermo('vibrato')).toMatchObject({ nome: 'Ver a minha voz', rota: '/ver-voz' });
    expect(ferramentaDoTermo('apoio')?.rota).toBe('/respirar');
    expect(ferramentaDoTermo('rudimento')?.rota).toBe('/maos');
    expect(ferramentaDoTermo('segunda-voz')?.rota).toBe('/vozes-de-apoio');
    expect(ferramentaDoTermo('power-chord')?.rota).toBe('/guitarra-nos-acordes?forma=power');
    expect(['dedilhado', 'capotraste'].map((t) => ferramentaDoTermo(t)?.rota)).toEqual(['/violao-nos-acordes?jeito=dedilhado', '/violao-nos-acordes']);
    expect(ferramentaDoTermo('virada')?.rota).toBe('/viradas');
    expect(ferramentaDoTermo('progressao')?.rota).toBe('/acordes?modo=tocar');
    expect(ferramentaDoTermo('bpm')?.nome).toBe('Metrônomo');
  });
  it('as outras não levam a lugar nenhum', () => {
    expect(ferramentaDoTermo('refrao')).toBeNull();
    expect(ferramentaDoTermo('constructor')).toBeNull();
  });
});
