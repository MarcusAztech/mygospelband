import type { Culto, ItemEscala } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { pendenciasDaEscala } from './pendencias';

const agora = new Date('2026-12-21T12:00:00Z');
const em = (dias: number) => new Date(agora.getTime() + dias * 86_400_000).toISOString();
const pessoa = (nome: string, funcao: string, confirmacao: ItemEscala['confirmacao'], extra: Partial<ItemEscala> = {}): ItemEscala => ({
  id: `${nome}-${funcao}`, membroId: nome, usuarioId: nome, nome, avatar: null, convidado: false, contato: null,
  funcao, tom: null, confirmacao, indisponivel: false, troca: null, presente: null, passouDoLimite: false, ...extra,
});
const culto = (id: string, dias: number, escala: ItemEscala[], musicas = 1): Culto => ({
  id, data: em(dias), local: null, tipo: 'culto', titulo: null, ministerioId: null, escala,
  repertorio: Array.from({ length: musicas }, (_, i) => ({ musicaId: `m${i}`, titulo: 'x', tom: null, ordem: i + 1, versao: null })),
});

describe('pendências da escala', () => {
  it('junta o que falta resolver, em ordem de data e urgência', () => {
    const r = pendenciasDaEscala([
      culto('a', 2, [pessoa('Ana', 'Voz', 'recusado'), pessoa('Bia', 'Teclado', 'pendente'), pessoa('Bia', 'Voz', 'pendente')], 0),
      culto('b', 5, []),
      culto('c', 6, [pessoa('Caio', 'Baixo', 'pendente', { indisponivel: true }), pessoa('Dani', 'Bateria', 'pendente')]),
      culto('velho', -1, []),
      culto('longe', 30, []),
    ], agora);
    expect(r.map((p) => [p.cultoId, p.texto])).toEqual([
      ['a', 'Ana não pode ir (Voz)'], ['a', '1 pessoa sem resposta'], ['a', 'sem repertório'],
      ['b', 'ninguém escalado'],
      ['c', 'Caio marcou que não pode (Baixo)'],
    ]);
  });

  it('lembra quem passa do limite de vezes por mês (aprendiz não conta)', () => {
    const r = pendenciasDaEscala([
      culto('a', 4, [pessoa('Ana', 'Voz', 'confirmado', { passouDoLimite: true }), pessoa('Bia', 'Baixo', 'confirmado', { passouDoLimite: true, aprendiz: true })]),
    ], agora);
    expect(r.map((p) => [p.texto, p.peso])).toEqual([['Ana (Voz): passa do tanto de vezes por mês que topa tocar', 1]]);
  });

  it('lembra a chamada de um encontro das últimas 24 horas sem ninguém marcado', () => {
    const r = pendenciasDaEscala([
      culto('ontem', -0.5, [pessoa('Ana', 'Voz', 'confirmado'), pessoa('Bia', 'Baixo', 'recusado')]),
      culto('feita', -0.4, [pessoa('Ana', 'Voz', 'confirmado', { presente: true }), pessoa('Caio', 'Teclado', 'confirmado')]),
      culto('antigo', -2, [pessoa('Ana', 'Voz', 'confirmado')]),
      culto('ninguem', -0.3, [pessoa('Dani', 'Voz', 'pendente')]),
    ], agora);
    expect(r.map((p) => [p.cultoId, p.texto, p.peso])).toEqual([['ontem', 'falta fazer a chamada: quem veio?', 1]]);
  });

  it('avisa quem está em dois encontros no mesmo horário', () => {
    const r = pendenciasDaEscala([
      culto('x', 3, [pessoa('Ana', 'Voz', 'confirmado', { choque: 'Também está em Ensaio · Jovens às 19:00' })]),
    ], agora);
    expect(r.map((p) => [p.texto, p.peso])).toEqual([['Ana (Voz): também está em Ensaio · Jovens às 19:00', 0]]);
  });

  it('troca pedida sem ninguém assumir é urgente e não conta como sem resposta', () => {
    const r = pendenciasDaEscala([
      culto('t', 1, [pessoa('Ana', 'Violão', 'pendente', { troca: { pedidaEm: agora.toISOString(), recado: null } })]),
    ], agora);
    expect(r.map((p) => [p.texto, p.peso])).toEqual([['Ana pediu troca (Violão): ninguém assumiu ainda', 0]]);
  });

  it('avisa vaga do ministério sem gente (quem recusou não conta)', () => {
    const c = { ...culto('x', 2, [pessoa('Ana', 'Voz', 'confirmado'), pessoa('Bia', 'Baixo', 'recusado')]), ministerioId: 'm1' };
    const vagas = new Map([['m1', [{ instrumento: 'voz' as const, quantidade: 3 }, { instrumento: 'baixo' as const, quantidade: 1 }]]]);
    expect(pendenciasDaEscala([c], agora, 14, vagas).map((p) => p.texto)).toEqual(['Bia não pode ir (Baixo)', 'falta Voz (2), Baixo']);
  });

  it('lembra o "vamos juntos" separado, só na semana do encontro e fora do rascunho', () => {
    const junto = 'Costuma vir junto com Bia, que não está neste encontro';
    const r = pendenciasDaEscala([
      culto('perto', 3, [pessoa('Ana', 'Voz', 'confirmado', { semJunto: junto })]),
      culto('longe', 10, [pessoa('Ana', 'Voz', 'confirmado', { semJunto: junto })]),
      culto('rasc', 4, [pessoa('Caio', 'Baixo', 'pendente', { semJunto: junto, rascunho: true })]),
    ], agora);
    expect(r.filter((p) => p.texto.includes('junto')).map((p) => [p.cultoId, p.texto, p.peso]))
      .toEqual([['perto', 'Ana: costuma vir junto com Bia, que não está neste encontro', 1]]);
  });
});
