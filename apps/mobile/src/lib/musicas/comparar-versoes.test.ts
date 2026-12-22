import type { VersaoMusica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { diferencasDaPrincipal } from './comparar-versoes';

const versao = (mapa: string, resto: Partial<VersaoMusica> = {}) => ({
  tom: 'D', bpm: 70, compasso: '4/4', duracaoSegundos: 240, ...resto,
  mapa: mapa.split(' ').filter(Boolean).map((p) => { const [parte, vezes] = p.split(':'); return { parte, vezes: Number(vezes ?? 1) }; }),
}) as unknown as VersaoMusica;

describe('diferenças para a versão principal', () => {
  it('não diz nada quando são iguais, mesmo com o mapa escrito de outro jeito', () => {
    expect(diferencasDaPrincipal(versao('Verso Coro:2', { tom: 'C#' }), versao('verso Coro Coro', { duracaoSegundos: 250, tom: 'Db' }))).toEqual([]);
  });
  it('conta tom, andamento, compasso e duração', () => {
    expect(diferencasDaPrincipal(versao(''), versao('', { tom: 'E', bpm: 78, compasso: '6/8', duracaoSegundos: 200 }))).toEqual([
      'Em E; a principal é em D', 'Mais rápida: 78 BPM, em vez de 70', 'Compasso 6/8, em vez de 4/4', '0:40 mais curta',
    ]);
  });
  it('conta partes a mais, a menos e repetidas', () => {
    expect(diferencasDaPrincipal(versao('Verso Coro Verso Coro Final'), versao('Verso Coro Ponte Coro:2'))).toEqual([
      'Tem Ponte, que a principal não tem', 'Não tem Final', 'Verso: 1x no total, em vez de 2x', 'Coro: 3x no total, em vez de 2x',
    ]);
  });
  it('avisa só a ordem quando as partes são as mesmas', () => {
    expect(diferencasDaPrincipal(versao('Verso Coro'), versao('Coro Verso'))).toEqual(['As mesmas partes, em outra ordem']);
  });
  it('cala sobre o que uma das duas não informou', () => {
    expect(diferencasDaPrincipal(versao('Verso', { tom: null, bpm: null }), versao('', { duracaoSegundos: null, compasso: null }))).toEqual([]);
  });
});
