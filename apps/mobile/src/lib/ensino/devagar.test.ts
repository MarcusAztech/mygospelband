import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { maisDevagar } from './devagar';

const batida = (bpm: number, compasso?: '4/4' | '6/8'): Exercicio => ({ id: 'a', tipo: 'batida', instrucao: 'Uma por tempo.', bpm, tempos: 8, compasso, golpes: [{ tempo: 0, sentido: 'baixo' }] });
const bpms = (ex: Exercicio) => maisDevagar(ex).map((p) => (p.ex as { bpm: number }).bpm);

describe('mais devagar', () => {
  it('oferece dois andamentos antes do pedido, do mais lento para o mais rápido, sem mudar o resto', () => {
    const ex = batida(80);
    expect(bpms(ex)).toEqual([48, 64]);
    expect(maisDevagar(ex)[0]).toEqual({ rotulo: '48 BPM', ex: { ...ex, bpm: 48 } });
  });
  it('não desce a um andamento em que os cliques ficam longe demais para seguir', () => {
    expect(bpms(batida(56))).toEqual([45]);
    expect(bpms(batida(44))).toEqual([]);
  });
  it('no 6/8 cada pulso tem três cliques, então dá para descer mais', () => {
    expect(bpms(batida(50, '6/8'))).toEqual([30, 40]);
  });
  it('serve para a levada, o ritmo no metrônomo e a troca de acordes no tempo', () => {
    const levada: Exercicio = { id: 'a', tipo: 'levada', instrucao: 'x', bpm: 70, tempos: 4, golpes: [{ tempo: 0, peca: 'bumbo' }] };
    const ritmo: Exercicio = { id: 'a', tipo: 'ritmo', instrucao: 'x', bpm: 70, nota: 60, batidas: 8 };
    const acordes: Exercicio = { id: 'a', tipo: 'acompanhar', instrucao: 'x', bpm: 70, tempos: 4, acordes: [{ nome: 'C', notas: [60], tempo: 0 }] };
    expect([levada, ritmo, acordes].map(bpms)).toEqual([[42, 56], [42, 56], [42, 56]]);
  });
  it('sem andamento, ou na música inteira, que já tem o "Repetir uma parte", não oferece', () => {
    expect(maisDevagar({ id: 'a', tipo: 'notas', instrucao: 'x', notas: [60] })).toEqual([]);
    expect(maisDevagar({ id: 'a', tipo: 'musica', instrucao: 'x', bpm: 80, tempos: 4, compasso: '4/4', partes: [{ nome: 'Verso', tempo: 0 }], golpes: [{ tempo: 0 }] } as unknown as Exercicio)).toEqual([]);
  });
});
