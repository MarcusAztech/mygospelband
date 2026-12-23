import type { Culto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { caminhoDaEquipe, caminhoDaPessoa, encontrosDaMusica, ensaioAntes, etapaDeAgora, faltaQuanto } from './caminho-dados';

const agora = new Date(2026, 11, 23, 17, 0);
const em = (dias: number, hora = 19) => new Date(2026, 11, 23 + dias, hora).toISOString();
const encontro = (id: string, dias: number, resto: object = {}) =>
  ({ id, data: em(dias), tipo: 'culto', ministerioId: 'm', escala: [], repertorio: [], ...resto }) as unknown as Culto;
const base = { igrejaId: 'i', agora, percentual: null, todos: [] as Culto[] };

describe('faltaQuanto', () => {
  it('conta dias do calendário', () => {
    expect(faltaQuanto(em(0, 20), agora)).toBe('hoje');
    expect(faltaQuanto(em(1, 8), agora)).toBe('amanhã');
    expect(faltaQuanto(em(4), agora)).toBe('em 4 dias');
    expect(faltaQuanto(em(-1), agora)).toBe('já foi');
  });
});

describe('caminho de quem toca', () => {
  it('sem resposta, a parada de agora é a escala', () => {
    const e = caminhoDaPessoa({ ...base, culto: encontro('c', 4), confirmacao: 'pendente' });
    expect(e.map((x) => x.chave)).toEqual(['escala', 'musicas', 'treino', 'culto']);
    expect(etapaDeAgora(e)).toBe(0);
    expect(e[1]).toMatchObject({ detalhe: 'a escolher', rota: null });
  });
  it('confirmado e com músicas, falta treinar', () => {
    const e = caminhoDaPessoa({ ...base, percentual: 40, culto: encontro('c', 4, { repertorio: [{ musicaId: 'x' }] }), confirmacao: 'confirmado' });
    expect(e[etapaDeAgora(e)]).toMatchObject({ chave: 'treino', detalhe: '40%' });
    expect(e[1]!.detalhe).toBe('1 música');
  });
  it('o ensaio entra no caminho quando existe', () => {
    const c = encontro('c', 4);
    const e = caminhoDaPessoa({ ...base, culto: c, todos: [c, encontro('e', 2, { tipo: 'ensaio' })], confirmacao: 'confirmado' });
    expect(e.map((x) => x.chave)).toEqual(['escala', 'musicas', 'treino', 'ensaio', 'culto']);
    expect(e[3]!.rota?.params.id).toBe('e');
  });
});

it('o ensaio é o mais perto, antes do culto e do mesmo ministério', () => {
  const c = encontro('c', 6);
  const todos = [c, encontro('longe', 1, { tipo: 'ensaio' }), encontro('perto', 5, { tipo: 'ensaio' }), encontro('depois', 7, { tipo: 'ensaio' }), encontro('outro', 5, { tipo: 'ensaio', ministerioId: 'z' })];
  expect(ensaioAntes(c, todos)?.id).toBe('perto');
});

describe('caminho da equipe', () => {
  it('conta cada pessoa uma vez e ignora quem recusou', () => {
    const escala = [
      { id: '1', membroId: 'a', confirmacao: 'confirmado' }, { id: '2', membroId: 'a', confirmacao: 'pendente' },
      { id: '3', membroId: 'b', confirmacao: 'confirmado' }, { id: '4', membroId: 'c', confirmacao: 'recusado' },
    ];
    expect(caminhoDaEquipe({ ...base, culto: encontro('c', 4, { escala }) })[0]).toMatchObject({ detalhe: '1 de 2', feito: false });
  });
  it('escala vazia está por montar', () => expect(caminhoDaEquipe({ ...base, culto: encontro('c', 4) })[0]).toMatchObject({ detalhe: 'a montar', feito: false }));
});

it('encontros da música: só os que vêm, em ordem', () => {
  const r = { repertorio: [{ musicaId: 'x' }] };
  expect(encontrosDaMusica([encontro('b', 9, r), encontro('a', 2, r), encontro('foi', -2, r), encontro('sem', 3)], 'x', agora).map((c) => c.id)).toEqual(['a', 'b']);
});
