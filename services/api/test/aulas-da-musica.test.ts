import { describe, expect, it } from 'vitest';
import { aulasDaMusica, ACORDES_DA_AULA } from '../src/conteudo/aulas-da-musica.js';
import { buscarAula, TRILHAS } from '../src/conteudo/trilhas.js';
import type { InstrumentoEnsino } from '@mgb/contratos';

const base = { tom: 'G', bpm: 72, compasso: '4/4', cifra: null as string[] | null };
const nada = { nivel: 1, concluidas: [] as string[] };
const ids = (i: InstrumentoEnsino, musica: Partial<typeof base>, pessoa: Partial<typeof nada> = {}) =>
  aulasDaMusica(i, { ...base, ...musica }, { ...nada, ...pessoa }).map((a) => a.aulaId);

describe('aulas que a música pede', () => {
  it('aponta a aula do acorde que a pessoa ainda não estudou, dizendo qual é', () => {
    const r = aulasDaMusica('violao', { ...base, cifra: ['G', 'Bm', 'D/F#', 'F#m7', 'G'] }, { nivel: 3, concluidas: [] });
    expect(r).toEqual([
      { aulaId: 'violao-4-1', titulo: 'Pestana: F e Bm', minutos: 10, motivo: 'Esta música tem Bm e F#m7.' },
      { aulaId: 'violao-4-2', titulo: 'O baixo depois da barra', minutos: 8, motivo: 'Esta música tem D/F#.' },
    ]);
  });

  it('aula concluída ou abaixo do nível da pessoa não aparece', () => {
    expect(ids('violao', { cifra: ['C', 'G', 'Bm'] })).toEqual(['violao-2-2', 'violao-4-1']);
    expect(ids('violao', { cifra: ['C', 'G', 'Bm'] }, { concluidas: ['violao-2-2'] })).toEqual(['violao-4-1']);
    expect(ids('violao', { cifra: ['C', 'G', 'Bm'] }, { nivel: 3 })).toEqual(['violao-4-1']);
  });

  it('o compasso vem primeiro, e são no máximo três', () => {
    expect(ids('violao', { compasso: '6/8', cifra: ['Em', 'C', 'D', 'Am', 'Bm'] })).toEqual(['violao-3-4', 'violao-2-1', 'violao-2-2']);
    for (const i of ['teclado', 'violao', 'guitarra', 'baixo', 'bateria'] as const) expect([i, ids(i, { compasso: '3/4' }).length]).toEqual([i, 1]);
  });

  it('na bateria, quem já fez a primeira aula de 6/8 recebe a seguinte, uma de cada vez', () => {
    const em68 = (pessoa: Partial<typeof nada>) => ids('bateria', { compasso: '6/8' }, pessoa);
    expect(em68({})).toEqual(['bateria-3-4']);
    expect(em68({ concluidas: ['bateria-3-4'] })).toEqual(['bateria-4-6']);
    expect(em68({ nivel: 5 })).toEqual(['bateria-7-1']);
    expect(em68({ concluidas: ['bateria-3-4', 'bateria-4-6', 'bateria-7-1', 'bateria-7-2'] })).toEqual(['bateria-7-3']);
    expect(em68({ concluidas: ['bateria-3-4', 'bateria-4-6', 'bateria-7-1', 'bateria-7-2', 'bateria-7-3', 'bateria-7-4'] })).toEqual([]);
  });

  it('lê o jeito brasileiro de escrever: D4 é Dsus4 e C9 é Cadd9', () => {
    expect(ids('violao', { cifra: ['D4', 'C9'] })).toEqual(['violao-4-3']);
    expect(ids('teclado', { cifra: ['D4'] })).toEqual(['teclado-4-1']);
  });

  it('acorde com sétima leva à aula de sétima, e não à do acorde simples', () => {
    expect(ids('violao', { cifra: ['D7'] })).toEqual(['violao-5-2']);
    expect(ids('teclado', { cifra: ['G7'] })).toEqual(['teclado-5-2']);
    expect(ids('violao', { cifra: ['A', 'E'] })).toEqual(['violao-5-1']);
  });

  it('música em tom menor leva à aula de tom menor, depois dos acordes que faltam', () => {
    expect(ids('violao', { tom: 'Em', cifra: ['Em', 'Bm'] })).toEqual(['violao-2-1', 'violao-4-1', 'violao-7-1']);
    for (const i of ['teclado', 'guitarra', 'baixo'] as const) expect([i, ids(i, { tom: 'Am' })]).toEqual([i, [`${i}-7-1`]]);
    expect(ids('bateria', { tom: 'Am' })).toEqual([]);
  });

  it('Dm e os acordes que puxam para o tom menor têm aula', () => {
    expect(ids('violao', { cifra: ['Dm', 'B7'] })).toEqual(['violao-7-2', 'violao-7-4']);
    expect(ids('teclado', { cifra: ['Dm7', 'E7', 'B7'] })).toEqual(['teclado-7-2', 'teclado-7-3', 'teclado-7-4']);
  });

  it('cada instrumento olha para o que é dele', () => {
    expect(ids('baixo', { cifra: ['G', 'D/F#'] })).toEqual(['baixo-4-1']);
    expect(ids('bateria', { bpm: 128, cifra: ['Bm'] })).toEqual(['bateria-4-1']);
    expect(ids('voz', { tom: 'Dm' })).toEqual(['voz-4-2']);
    expect(ids('guitarra', { compasso: '6/8' })).toEqual(['guitarra-4-4']);
  });

  it('sem cifra e em 4/4 não inventa nada', () => {
    for (const { instrumento } of TRILHAS) expect(ids(instrumento, {})).toEqual([]);
  });

  it('a aula indicada para um acorde ensina mesmo aquele acorde', () => {
    for (const mapa of Object.values(ACORDES_DA_AULA)) for (const [aulaId, acordes] of Object.entries(mapa)) {
      const nomes = buscarAula(aulaId)!.exercicios.flatMap((e) => (e.tipo === 'acorde' ? [e.nome] : e.tipo === 'cifras' || e.tipo === 'progressao' ? e.acordes.map((a) => a.nome) : []));
      expect([aulaId, nomes]).toEqual([aulaId, expect.arrayContaining(acordes)]);
    }
  });
});
