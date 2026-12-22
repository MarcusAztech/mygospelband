import { ParteMapa, notaDaParte, quemToca } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { espera, meusInstrumentos } from './meus-instrumentos';

describe('quem toca em cada parte', () => {
  it('escreve do jeito mais curto', () => {
    expect(quemToca(['violao', 'voz'])).toBe('Só voz e violão');
    expect(quemToca(['voz'])).toBe('Só voz');
    expect(quemToca(['voz', 'violao', 'guitarra', 'teclado', 'baixo'])).toBe('Sem bateria');
    expect([quemToca(undefined), quemToca([]), quemToca(['voz', 'violao', 'guitarra', 'teclado', 'baixo', 'bateria'])]).toEqual([null, null, null]);
    expect(notaDaParte({ tocam: ['voz', 'teclado'], observacao: 'bem baixo' })).toBe('Só voz e teclado · bem baixo');
    expect(notaDaParte({})).toBe('');
  });

  it('recusa lista vazia e instrumento que não existe', () => {
    expect(ParteMapa.safeParse({ parte: 'Refrão', tocam: ['harpa'] }).success).toBe(false);
    expect(ParteMapa.safeParse({ parte: 'Refrão', tocam: [] }).success).toBe(false);
    expect(ParteMapa.parse({ parte: 'Refrão' }).tocam).toBeUndefined();
  });

  it('sabe quando a pessoa espera, pela escala dela', () => {
    const escala = [
      { usuarioId: 'eu', funcao: 'Bateria', confirmacao: 'pendente' as const }, { usuarioId: 'eu', funcao: 'Som', confirmacao: 'confirmado' as const },
      { usuarioId: 'eu', funcao: 'Baixo', confirmacao: 'recusado' as const }, { usuarioId: 'outra', funcao: 'Voz', confirmacao: 'confirmado' as const },
    ];
    expect(meusInstrumentos(escala, 'eu')).toEqual(['bateria']);
    expect(meusInstrumentos(escala, undefined)).toEqual([]);
    expect(espera({ tocam: ['voz'] }, ['bateria'])).toBe(true);
    expect(espera({ tocam: ['voz', 'bateria'] }, ['bateria'])).toBe(false);
    expect(espera({}, ['bateria'])).toBe(false);
    expect(espera({ tocam: ['voz'] }, [])).toBe(false);
  });
});
