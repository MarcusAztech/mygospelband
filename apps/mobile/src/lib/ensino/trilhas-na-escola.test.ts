import { describe, expect, it } from 'vitest';
import type { InstrumentoEnsino } from '@mgb/contratos';
import { modulosAVista, trilhasNaEscola } from './trilhas-na-escola';

const todas = (['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria'] as InstrumentoEnsino[]).map((instrumento) => ({ instrumento }));
const nomes = (lista: { instrumento: string }[]) => lista.map((t) => t.instrumento);

describe('trilhasNaEscola', () => {
  it('quem já nivelou encontra as trilhas dele logo no começo e as outras no fim', () => {
    const { noComeco, noFim } = trilhasNaEscola(todas, ['bateria', 'voz']);
    expect(nomes(noComeco)).toEqual(['voz', 'bateria']);
    expect(nomes(noFim)).toEqual(['teclado', 'violao', 'guitarra', 'baixo']);
  });
  it('quem chega agora vê todas antes dos treinos e das ferramentas', () => {
    const { noComeco, noFim } = trilhasNaEscola(todas, []);
    expect(nomes(noComeco)).toEqual(nomes(todas));
    expect(noFim).toEqual([]);
  });
  it('instrumento sem trilha não esconde nenhuma', () => {
    const { noComeco, noFim } = trilhasNaEscola(todas.slice(0, 2), ['baixo']);
    expect(nomes(noComeco)).toEqual(['teclado', 'voz']);
    expect(noFim).toEqual([]);
  });
});

describe('modulosAVista', () => {
  const modulos = ['a', 'b', 'c'].map((id) => ({ id, aulas: [1, 2].map((n) => ({ id: `${id}${n}` })) }));
  const vistos = (proxima: string | undefined, feitas: string[]) => modulosAVista(modulos, proxima, new Set(feitas)).map((m) => m.id);

  it('mostra só o módulo da próxima aula', () => {
    expect(vistos('b2', ['a1', 'a2', 'b1'])).toEqual(['b']);
  });
  it('ao acabar um módulo, ele ainda aparece, para dar para fechar', () => {
    expect(vistos('b1', ['a1', 'a2'])).toEqual(['a', 'b']);
  });
  it('quem entrou direto no segundo módulo não vê o que pulou', () => {
    expect(vistos('b1', [])).toEqual(['b']);
  });
  it('com tudo feito, mostra o último', () => {
    expect(vistos(undefined, ['a1'])).toEqual(['c']);
  });
});
