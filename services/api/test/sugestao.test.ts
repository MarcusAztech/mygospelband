import { describe, expect, it } from 'vitest';
import { faltamNasVagas, fraseDasVagas } from '@mgb/contratos';
import { comFixos, datasDosEncontros, substitutosEmOrdem, sugerir, vagasQueFaltam, type Candidato } from '../src/servicos/sugestao.js';

const c = (membroId: string, instrumentos: Candidato['instrumentos'], vezes = 0, ultima: Date | null = null): Candidato =>
  ({ membroId, nome: membroId, avatar: null, instrumentos, vezes, ultima });

describe('sugestão de escala por rodízio', () => {
  it('vagas da formação menos o que já está na escala', () => {
    expect(vagasQueFaltam('Voz e violão', [], ['Voz'])).toEqual(['violao']);
    expect(vagasQueFaltam('Banda completa', [], ['Voz', 'Bateria'])).toEqual(['voz', 'teclado', 'violao', 'guitarra', 'baixo']);
    expect(vagasQueFaltam('Banda completa', [], ['Voz'], [{ instrumento: 'voz', quantidade: 3 }, { instrumento: 'baixo', quantidade: 1 }])).toEqual(['voz', 'voz', 'baixo']);
    expect(vagasQueFaltam(null, ['teclado', 'voz', 'outro', 'teclado'], [])).toEqual(['teclado', 'voz', 'voz']);
  });

  it('quem tocou menos entra; a vaga mais difícil é preenchida primeiro; cada um uma vez', () => {
    const r = sugerir(['voz', 'violao', 'baixo'], [
      c('ana', ['voz', 'violao'], 0), c('bia', ['voz'], 3), c('caio', ['voz'], 1),
    ]);
    // Violão só a Ana toca: ela vai para o violão, e a voz fica com quem tocou menos (Caio).
    expect(r.sugestoes.map((s) => [s.funcao, s.membroId])).toEqual([['Voz', 'caio'], ['Violão', 'ana']]);
    expect(r.semGente).toEqual(['Baixo']);
    expect(r.sugestoes[0]!.motivo).toBe('tocou 1 vez nos últimos 60 dias');
  });

  it('quem pediu "pelo menos N vezes por mês" e ainda não chegou vem na frente, mesmo tendo tocado mais', () => {
    const r = sugerir(['voz'], [c('ana', ['voz'], 0), { ...c('bia', ['voz'], 4), querMais: { min: 3, tem: 1 } }]);
    expect(r.sugestoes[0]!.membroId).toBe('bia');
    expect(r.sugestoes[0]!.motivo).toBe('quer tocar pelo menos 3 vezes por mês e tem 1 neste mês');
  });

  it('empate: quem está há mais tempo sem tocar', () => {
    const r = sugerir(['teclado'], [c('x', ['teclado'], 0, new Date('2026-12-01')), c('y', ['teclado'], 0, new Date('2026-10-01'))]);
    expect(r.sugestoes[0]!.membroId).toBe('y');
    expect(r.sugestoes[0]!.motivo).toMatch(/^não toca desde /);
  });

  it('escala fixa: quem tem lugar fixo e está livre entra primeiro; o resto vai pelo rodízio', () => {
    const lista = [c('ana', ['violao'], 0), c('bia', ['violao', 'voz'], 4), c('caio', ['voz'], 0)];
    const fixos = [
      { membroId: 'bia', instrumento: 'violao' as const, descricao: 'Todo 1º domingo do mês' },
      { membroId: 'dani', instrumento: 'voz' as const, descricao: 'Todo domingo' }, // não está livre
      { membroId: 'caio', instrumento: 'bateria' as const, descricao: 'Todo domingo' }, // sem vaga
    ];
    const r = comFixos(['violao', 'voz'], lista, fixos);
    expect(r.sugestoes.map((x) => [x.funcao, x.membroId, x.motivo])).toEqual([
      ['Violão', 'bia', 'escala fixa: todo 1º domingo do mês'],
      ['Voz', 'caio', 'ainda não tocou'],
    ]);
    expect(r.semGente).toEqual([]);
  });

  it('substitutos: quem vai junto com alguém do encontro sobe, se não estiver bem atrás no rodízio', () => {
    const noEncontro = new Map([['ana', 'Ana Souza']]);
    const lista = [c('bia', ['violao'], 0), { ...c('caio', ['violao'], 1), junto: ['ana'] }, { ...c('dani', ['violao'], 3), junto: ['ana'] }];
    const r = substitutosEmOrdem(lista, noEncontro);
    expect(r.map((x) => x.membroId)).toEqual(['caio', 'bia', 'dani']);
    expect(r[0]!.motivo).toBe('vai junto com Ana; tocou 1 vez nos últimos 60 dias');
    expect(r[2]!.motivo).toBe('tocou 3 vezes nos últimos 60 dias');
    expect(substitutosEmOrdem(lista, new Map()).map((x) => x.membroId)).toEqual(['bia', 'caio', 'dani']);
  });

  it('vamos juntos: quem vai junto com alguém do encontro passa à frente, se não estiver bem atrás na fila', () => {
    const ana = { ...c('ana', ['voz'], 0), nome: 'Ana Lima' };
    const bia = c('bia', ['violao'], 0);
    const caio = { ...c('caio', ['violao'], 1), junto: ['ana'] };
    const r = sugerir(['voz', 'violao'], [ana, bia, caio]);
    expect(r.sugestoes.map((s) => s.membroId)).toEqual(['ana', 'caio']);
    expect(r.sugestoes[1]!.motivo).toBe('vai junto com Ana; tocou 1 vez nos últimos 60 dias');
    // Bem atrás na fila (2 vezes a mais), o rodízio vale.
    expect(sugerir(['voz', 'violao'], [ana, bia, { ...caio, vezes: 2 }]).sugestoes[1]!.membroId).toBe('bia');
    // Quem já está escalado no encontro também puxa o par.
    expect(sugerir(['violao'], [bia, caio], new Map([['ana', 'Ana Lima']])).sugestoes[0]!.membroId).toBe('caio');
  });

  it('datas dos encontros semanais em Brasília', () => {
    // Segunda, 21/12/2026, 23:00 em Brasília (02:00 UTC de terça).
    const de = new Date('2026-12-22T02:00:00Z');
    const d = datasDosEncontros([{ dia: 0, hora: '19:00' }, { dia: 2, hora: '20:00' }], de, 2);
    expect(d.map((x) => x.toISOString())).toEqual([
      '2026-12-22T23:00:00.000Z', '2026-12-27T22:00:00.000Z', '2026-12-29T23:00:00.000Z', '2027-01-03T22:00:00.000Z',
    ]);
  });
});

describe('vagas do ministério', () => {
  it('diz o que falta, sem contar quem recusou', () => {
    const vagas = [{ instrumento: 'voz' as const, quantidade: 2 }, { instrumento: 'baixo' as const, quantidade: 1 }, { instrumento: 'teclado' as const, quantidade: 1 }];
    const f = faltamNasVagas(vagas, [{ funcao: 'Voz', confirmacao: 'confirmado' }, { funcao: 'Voz', confirmacao: 'recusado' }, { funcao: 'Teclado', confirmacao: 'pendente' }]);
    expect(f).toEqual([{ funcao: 'Voz', faltam: 1 }, { funcao: 'Baixo', faltam: 1 }]);
    expect(faltamNasVagas([{ instrumento: 'baixo', quantidade: 1 }], [{ funcao: 'Baixo', confirmacao: 'confirmado', aprendiz: true }])).toEqual([{ funcao: 'Baixo', faltam: 1 }]);
    expect(fraseDasVagas([{ funcao: 'Voz', faltam: 2 }, { funcao: 'Baixo', faltam: 1 }])).toBe('Voz (2), Baixo');
  });
});

describe('encontroDaData', () => {
  it('acha o horário fixo pelo dia e hora de Brasília', async () => {
    const { encontroDaData } = await import('@mgb/contratos');
    const encontros = [{ dia: 0, hora: '19:00', nome: 'Culto' }, { dia: 4, hora: '20:00', nome: 'Ensaio' }];
    expect(encontroDaData(encontros, '2026-12-27T22:00:00Z')?.nome).toBe('Culto'); // domingo 19:00 em Brasília
    expect(encontroDaData(encontros, '2026-12-24T23:00:00Z')?.nome).toBe('Ensaio'); // quinta 20:00
    expect(encontroDaData(encontros, '2026-12-27T19:00:00Z')).toBeUndefined();
  });
});

describe('tempoNoMinisterio', () => {
  it('conta meses e anos inteiros', async () => {
    const { tempoNoMinisterio } = await import('@mgb/contratos');
    const agora = new Date('2026-12-22T12:00:00Z');
    expect(tempoNoMinisterio('2026-12-01T00:00:00Z', agora)).toBe('chegou neste mês');
    expect(tempoNoMinisterio('2026-11-25T00:00:00Z', agora)).toBe('chegou neste mês');
    expect(tempoNoMinisterio('2026-09-10T00:00:00Z', agora)).toBe('há 3 meses');
    expect(tempoNoMinisterio('2025-12-22T00:00:00Z', agora)).toBe('há 1 ano');
    expect(tempoNoMinisterio('2024-10-01T00:00:00Z', agora)).toBe('há 2 anos e 2 meses');
  });
});
