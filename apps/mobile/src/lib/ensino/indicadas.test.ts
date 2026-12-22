import type { AulaIndicada, AulasDoCulto, Trilha } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { aulasParaIndicar, faltaIndicar, fraseDoGrupo, porQueAAula, recadoDoCulto, resumoDaAula, quemToca, situacaoDaIndicada, subtituloDaMinha } from './indicadas';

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

describe('indicar para várias pessoas', () => {
  const pessoas = [
    { membroId: 'a', nome: 'Ana', instrumentos: ['baixo'] }, { membroId: 'b', nome: 'Bia', instrumentos: ['voz', 'violao'] }, { membroId: 'c', nome: 'Caio', instrumentos: [] },
  ] as const;
  it('já vem marcado quem toca o instrumento da aula', () => {
    expect(quemToca(pessoas, 'violao')).toEqual(['b']);
    expect(quemToca(pessoas, 'bateria')).toEqual([]);
  });
  it('conta o que aconteceu, com o motivo de quem ficou de fora', () => {
    expect(fraseDoGrupo({ indicadas: 1, puladas: [] })).toBe('Indicada para 1 pessoa.');
    expect(fraseDoGrupo({ indicadas: 3, puladas: [{ membroId: 'a', nome: 'Ana', motivo: 'ja_indicada' }, { membroId: 'b', nome: 'Bia', motivo: 'demais' }] }))
      .toBe('Indicada para 3 pessoas. Ana já tinha esta aula por fazer. Bia já está com 10 aulas por fazer.');
    expect(fraseDoGrupo({ indicadas: 0, puladas: [{ membroId: 'a', nome: 'Ana', motivo: 'ja_indicada' }] })).toBe('Ninguém novo recebeu. Ana já tinha esta aula por fazer.');
  });
});

describe('aulas que o culto pede', () => {
  const pessoa = (membroId: string, situacao: 'indicada' | 'feita' | null) => ({ membroId, nome: `Pessoa ${membroId}`, situacao });
  const item = (...pessoas: ReturnType<typeof pessoa>[]): AulasDoCulto['itens'][number] => ({
    aulaId: 'violao-4-1', titulo: 'Pestana', instrumento: 'violao', minutos: 10,
    musicas: [{ titulo: 'Primeira', motivo: 'Esta música tem Bm.' }, { titulo: 'Segunda', motivo: 'Esta música é em 6/8.' }], pessoas });

  it('diz qual música pede, pelo nome', () => {
    expect(porQueAAula(item(pessoa('a', null)))).toEqual(['"Primeira" tem Bm.', '"Segunda" é em 6/8.']);
  });
  it('só indica a quem ainda não recebeu', () => {
    expect(faltaIndicar(item(pessoa('a', null), pessoa('b', 'indicada'), pessoa('c', 'feita')))).toEqual(['a']);
  });
  it('resume quem já recebeu e quem já fez', () => {
    expect(resumoDaAula(pessoa('a', null))).toBe('ainda não indicada');
    expect(resumoDaAula(pessoa('a', 'indicada'))).toBe('indicada');
    expect(resumoDaAula(pessoa('a', 'feita'))).toBe('fez');
  });
  it('o recado leva o dia do culto no fuso daqui', () => {
    expect(recadoDoCulto('2026-12-28T00:30:00.000Z')).toBe('Para o culto de 27/12.');
  });
});
