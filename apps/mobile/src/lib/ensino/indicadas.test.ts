import type { AulaIndicada, Trilha } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { aulasParaIndicar, situacaoDaIndicada, subtituloDaMinha } from './indicadas';

const indicada = (mais: Partial<AulaIndicada> = {}): AulaIndicada => ({
  id: 'i', aulaId: 'baixo-1-1', titulo: 'Aula', instrumento: 'baixo', recado: null, indicadaPor: 'João Silva', criadoEm: '2026-12-20T15:00:00.000Z', feitaEm: null, ...mais });
const modulo = (id: string, ...aulas: string[]) => ({ id, titulo: id, aulas: aulas.map((a) => ({ id: a, titulo: a, minutos: 5 })) });
const trilhas = [{ instrumento: 'baixo', modulos: [modulo('baixo-1', 'baixo-1-1', 'baixo-1-2'), modulo('baixo-2', 'baixo-2-1')] }] as unknown as Trilha[];

describe('aulas indicadas na tela', () => {
  it('diz à liderança se foi feita, e desde quando espera', () => {
    expect(situacaoDaIndicada(indicada())).toBe('Ainda não fez · pedida em 20/12 por João');
    expect(situacaoDaIndicada(indicada({ indicadaPor: null }))).toBe('Ainda não fez · pedida em 20/12');
    // 1h de 23/12 em UTC ainda é dia 22 em São Paulo.
    expect(situacaoDaIndicada(indicada({ feitaEm: '2026-12-23T01:00:00.000Z' }))).toBe('Feita em 22/12');
  });
  it('mostra ao músico o recado, quem pediu e, com mais de uma igreja, de onde veio', () => {
    expect(subtituloDaMinha({ ...indicada({ recado: 'Para domingo' }), igreja: 'Cen' }, false)).toBe('João: "Para domingo"');
    expect(subtituloDaMinha({ ...indicada(), igreja: 'Cen' }, true)).toBe('João indicou · Cen');
    expect(subtituloDaMinha({ ...indicada({ indicadaPor: null, recado: 'Oi' }), igreja: 'Cen' }, false)).toBe('Liderança: "Oi"');
  });
  it('só oferece aula que ainda não está pedida em aberto', () => {
    const ids = (abertas: AulaIndicada[]) => aulasParaIndicar(trilhas, 'baixo', 'baixo-1', abertas).map((a) => a.id);
    expect(ids([])).toEqual(['baixo-1-1', 'baixo-1-2']);
    expect(ids([indicada()])).toEqual(['baixo-1-2']);
    expect(ids([indicada({ feitaEm: '2026-12-21T15:00:00.000Z' })])).toEqual(['baixo-1-1', 'baixo-1-2']);
    expect(aulasParaIndicar(trilhas, 'baixo', 'baixo-9', [])).toEqual([]);
  });
});
