import { AulaAberta, PraticaLivre } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { TREINO_DA_AULA, treinoDaAula } from '../src/conteudo/treino-da-aula.js';
import { buscarAula, TRILHAS } from '../src/conteudo/trilhas.js';
import { serveParaInstrumento } from '../src/servicos/pratica-livre.js';

const aulasDe = (t: (typeof TRILHAS)[number]) => t.modulos.flatMap((m) => m.aulas.map((a) => a.id));

describe('o treino rápido que firma cada aula', () => {
  it('só aponta aulas que existem', () => {
    expect(Object.keys(TREINO_DA_AULA).filter((id) => !buscarAula(id))).toEqual([]);
  });

  it('nunca oferece um treino que não serve para o instrumento da aula', () => {
    const errados = TRILHAS.flatMap((t) => aulasDe(t).filter((id) => {
      const treino = treinoDaAula(id);
      return treino && !serveParaInstrumento(treino.tipo, t.instrumento);
    }));
    expect(errados).toEqual([]);
  });

  it('a maior parte das aulas de cada instrumento tem o seu', () => {
    for (const t of TRILHAS) {
      const ids = aulasDe(t);
      expect([t.instrumento, ids.filter((id) => treinoDaAula(id)).length / ids.length > 0.6]).toEqual([t.instrumento, true]);
    }
  });

  it('todo treino rápido aparece em alguma aula', () => {
    const usados = new Set(Object.values(TREINO_DA_AULA).map((t) => t.tipo));
    expect(PraticaLivre.options.filter((p) => !usados.has(p))).toEqual([]);
  });

  it('a aula de 3/4 e a de 6/8 levam a dizer o compasso', () => {
    for (const id of ['teclado-3-4', 'violao-4-6', 'guitarra-5-1', 'baixo-3-4', 'bateria-4-5']) expect([id, treinoDaAula(id)?.tipo]).toEqual([id, 'compasso']);
  });

  it('as aulas do módulo 7 da bateria e do canto têm o seu', () => {
    for (const i of ['bateria', 'voz']) for (const n of [1, 2, 3, 4]) expect([i, n, treinoDaAula(`${i}-7-${n}`)]).not.toEqual([i, n, null]);
  });

  it('a aula de dedilhado leva ao dedilhado', () => {
    expect(treinoDaAula('violao-4-5')?.tipo).toBe('dedilhado');
  });

  it('a aula de inversões leva aos acordes perto da mão', () => {
    expect(treinoDaAula('teclado-2-4')?.tipo).toBe('inversoes');
  });

  it('as aulas de passagem do baixo levam a ligar os acordes', () => {
    for (const id of ['baixo-3-2', 'baixo-4-3']) expect([id, treinoDaAula(id)?.tipo]).toEqual([id, 'ligar']);
  });

  it('afinar o instrumento não tem treino rápido', () => {
    expect(treinoDaAula('violao-1-1')).toBeNull();
  });

  it('o motivo é uma frase curta, terminada em ponto', () => {
    for (const [id, { motivo }] of Object.entries(TREINO_DA_AULA)) expect([id, motivo.length <= 110 && motivo.endsWith('.')]).toEqual([id, true]);
  });

  it('a aula aberta leva o treino junto', () => {
    const aula = buscarAula('violao-2-2')!;
    expect(AulaAberta.parse({ ...aula, treino: treinoDaAula(aula.id) }).treino?.tipo).toBe('trocas');
  });
});
