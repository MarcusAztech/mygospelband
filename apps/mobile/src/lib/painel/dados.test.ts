import type { Culto, ItemEscala, Membro, Ministerio, Musica, RelatorioEscala, Vaga } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { alertaDaPessoa, gradeDaEscala, itemAtivo, MENU, resumoDosEncontros, segueNoPainel, tabelaDeMusicas, tabelaDePessoas } from './dados';

const agora = new Date('2026-12-22T12:00:00Z');
const pessoa = (nome: string, funcao: string, extra: Partial<ItemEscala> = {}) =>
  ({ id: nome, nome, funcao, confirmacao: 'pendente', convidado: false, indisponivel: false, troca: null, passouDoLimite: false, ...extra }) as ItemEscala;
const culto = (data: string, escala: ItemEscala[], ministerioId: string | null = 'm1') => ({ id: data, data, ministerioId, escala, repertorio: [] }) as unknown as Culto;

describe('quando o menu do painel aparece', () => {
  it('entra em /painel e continua nas telas de gestão', () => {
    expect(segueNoPainel(false, '/painel')).toBe(true);
    expect(segueNoPainel(false, '/painel/escalas')).toBe(true);
    for (const t of ['/membros', '/culto/123', '/culto-novo', '/musica/9', '/ministerio/7', '/historico', '/plano']) expect(segueNoPainel(true, t)).toBe(true);
  });

  it('quem está no app não ganha o menu ao abrir uma tela de gestão', () => {
    expect(segueNoPainel(false, '/membros')).toBe(false);
  });

  it('sai ao voltar para as abas, a aula ou o telão', () => {
    for (const t of ['/', '/ministerio', '/musicas', '/escola', '/perfil', '/aula/1', '/telao/1', '/entrar']) expect(segueNoPainel(true, t)).toBe(false);
  });

  it('acende um item só por tela', () => {
    const acesos = (t: string) => MENU.flatMap((g) => g.itens).filter((i) => itemAtivo(i, t)).map((i) => i.rotulo);
    expect(acesos('/painel')).toEqual(['Visão geral']);
    expect(acesos('/painel/escalas')).toEqual(['Escala do mês']);
    expect(acesos('/culto/1')).toEqual(['Escala do mês']);
    expect(acesos('/musicas-lista')).toEqual(['Músicas']);
    expect(acesos('/repertorio/1')).toEqual(['Repertórios']);
  });
});

describe('grade da escala', () => {
  const vagas = new Map<string, Vaga[]>([['m1', [{ instrumento: 'voz', quantidade: 2 }]]]);
  const futuro = culto('2026-12-27T13:00:00Z', [pessoa('Ana', 'Voz'), pessoa('Bia', 'Voz', { confirmacao: 'recusado' }), pessoa('Léo', 'Sax')]);

  it('mostra a banda sempre e o resto só quando usado ou pedido', () => {
    const funcoes = gradeDaEscala([futuro], vagas, agora).map((l) => l.funcao);
    expect(funcoes).toEqual(['Ministro', 'Voz', 'Teclado', 'Violão', 'Guitarra', 'Baixo', 'Bateria', 'Sax']);
    expect(gradeDaEscala([futuro], vagas, agora, true).map((l) => l.funcao)).toContain('Projeção');
  });

  it('quem recusou não fecha a vaga, e encontro passado não cobra vaga', () => {
    const voz = (c: Culto) => gradeDaEscala([c], vagas, agora).find((l) => l.funcao === 'Voz')!.celulas[0]!;
    expect(voz(futuro).pessoas).toHaveLength(2);
    expect(voz(futuro).faltam).toBe(1);
    expect(voz({ ...futuro, data: '2026-12-20T13:00:00Z' }).faltam).toBe(0);
    expect(voz({ ...futuro, ministerioId: null }).faltam).toBe(0);
  });

  it('avisa primeiro o que é mais grave', () => {
    expect(alertaDaPessoa(pessoa('Ana', 'Voz'))).toBeNull();
    expect(alertaDaPessoa(pessoa('Ana', 'Voz', { confirmacao: 'recusado', indisponivel: true }))).toBe('Não pode ir');
    expect(alertaDaPessoa(pessoa('Ana', 'Voz', { choque: 'Também está em Ensaio às 19:00' }))).toBe('Também está em Ensaio às 19:00');
  });
});

it('resume os próximos 14 dias sem contar recusa, convidado nem o que passou', () => {
  const r = resumoDosEncontros([
    culto('2026-12-20T13:00:00Z', [pessoa('Velho', 'Voz')]),
    culto('2026-12-27T13:00:00Z', [pessoa('Ana', 'Voz', { confirmacao: 'confirmado' }), pessoa('Léo', 'Baixo'), pessoa('Bia', 'Voz', { confirmacao: 'recusado' }), pessoa('Rafa', 'Bateria', { convidado: true })]),
    culto('2027-01-30T13:00:00Z', [pessoa('Longe', 'Voz')]),
  ], agora);
  expect(r).toEqual({ encontros: 1, escalados: 2, confirmados: 1, semResposta: 1 });
});

describe('tabelas', () => {
  const membros = [{ id: 'a', nome: 'João' }, { id: 'b', nome: 'Ana' }] as Membro[];
  const ministerios = [{ id: 'm1', nome: 'Louvor', membros: [{ membroId: 'a' }] }] as Ministerio[];
  const rel = { pessoas: [{ membroId: 'a', vezes: 3, ultima: '2026-12-20T13:00:00Z' }] } as RelatorioEscala;

  it('acha a pessoa sem acento e pelo ministério, e ordena por quem tocou menos', () => {
    expect(tabelaDePessoas(membros, ministerios, rel, 'joao', 'nome').map((l) => l.membro.id)).toEqual(['a']);
    expect(tabelaDePessoas(membros, ministerios, rel, 'louvor', 'nome')[0]).toMatchObject({ ministerios: ['Louvor'], vezes: 3 });
    expect(tabelaDePessoas(membros, ministerios, rel, '', 'nome').map((l) => l.membro.id)).toEqual(['b', 'a']);
    expect(tabelaDePessoas(membros, ministerios, rel, '', 'mais').map((l) => l.membro.id)).toEqual(['a', 'b']);
  });

  it('põe na frente a música parada há mais tempo e deixa a nunca tocada no fim', () => {
    const m = (titulo: string, ultimaVez: string | null, vezesRecentes = 0) => ({ titulo, autores: [], versoes: [{ interprete: 'Coral Sião' }], uso: { ultimaVez, vezesRecentes } }) as unknown as Musica;
    const lista = [m('Nunca', null), m('Nova', '2026-12-01', 5), m('Antiga', '2026-01-01', 1)];
    expect(tabelaDeMusicas(lista, '', 'parada').map((x) => x.titulo)).toEqual(['Antiga', 'Nova', 'Nunca']);
    expect(tabelaDeMusicas(lista, '', 'mais')[0]!.titulo).toBe('Nova');
    expect(tabelaDeMusicas(lista, 'siao', 'titulo')).toHaveLength(3);
  });
});
