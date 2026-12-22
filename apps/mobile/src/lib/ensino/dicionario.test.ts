import type { TermoDoDicionario } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { aulasDoTermo, buscarTermos, passosParaTocar, termosDaAula } from './dicionario';

const aula = (id: string) => ({ id, titulo: id, instrumento: id.split('-')[0] as 'teclado' });
const termo = (id: string, extra: Partial<TermoDoDicionario> = {}): TermoDoDicionario =>
  ({ id, termo: id, outros: [], tema: 'notas', texto: 'Um texto.', som: null, veja: [], aulas: [], ...extra });
const LISTA = [
  termo('terca', { termo: 'Terça', aulas: [aula('voz-3-2'), aula('baixo-4-2')] }),
  termo('pestana', { termo: 'Pestana', tema: 'instrumentos', texto: 'O indicador deitado. Serve para o Fá.', aulas: [aula('violao-4-1')] }),
  termo('acorde', { termo: 'Acorde', tema: 'acordes', texto: 'Notas juntas. A terça diz se é maior.', aulas: [aula('violao-4-1'), aula('voz-3-2'), aula('teclado-2-1')] }),
  termo('bpm', { termo: 'BPM', outros: ['Andamento'], tema: 'ritmo' }),
];
const ids = (l: TermoDoDicionario[]) => l.map((t) => t.id);

describe('dicionário na tela', () => {
  it('sem busca, mostra tudo em ordem alfabética, sem ligar para acento', () => {
    expect(ids(buscarTermos(LISTA, '', null))).toEqual(['acorde', 'bpm', 'pestana', 'terca']);
  });
  it('acha sem acento, por outro nome, e põe quem tem a palavra no nome antes de quem só cita', () => {
    expect(ids(buscarTermos(LISTA, 'terca', null))).toEqual(['terca', 'acorde']);
    expect(ids(buscarTermos(LISTA, ' ANDAM', null))).toEqual(['bpm']);
    expect(buscarTermos(LISTA, 'xyz', null)).toEqual([]);
  });
  it('o tema filtra, mas quem busca procura em tudo', () => {
    expect(ids(buscarTermos(LISTA, '', 'ritmo'))).toEqual(['bpm']);
    expect(ids(buscarTermos(LISTA, 'pest', 'ritmo'))).toEqual(['pestana']);
  });
  it('na aula, a palavra mais rara vem primeiro, até o limite', () => {
    expect(ids(termosDaAula(LISTA, 'violao-4-1'))).toEqual(['pestana', 'acorde']);
    expect(ids(termosDaAula(LISTA, 'violao-4-1', 1))).toEqual(['pestana']);
    expect(termosDaAula(LISTA, 'teclado-9-9')).toEqual([]);
  });
  it('no exemplo, um passo começa quando o outro acaba, e o acorde dura mais do que a nota', () => {
    const [a, b, c] = passosParaTocar([[60], [64], [60, 64]]);
    expect(a!.em).toBe(0);
    expect(b!.em).toBeCloseTo(a!.dura);
    expect(c!.em).toBeCloseTo(b!.em + b!.dura);
    expect(c!.dura).toBeGreaterThan(b!.dura);
  });
  it('as aulas do instrumento da pessoa vêm na frente', () => {
    expect(aulasDoTermo(LISTA[2]!, ['teclado'], 2).map((a) => a.id)).toEqual(['teclado-2-1', 'violao-4-1']);
    expect(aulasDoTermo(LISTA[2]!, [], 2).map((a) => a.id)).toEqual(['violao-4-1', 'voz-3-2']);
  });
});
