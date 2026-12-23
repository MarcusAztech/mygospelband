import { describe, expect, it } from 'vitest';
import { conquistas, diaLocal, montarDia, ordemDasMusicas, proximaRevisao, sequencia, somarDias, type DadosDoDia } from '../src/conteudo/dia.js';

const HOJE = '2026-12-22';

describe('dia e sequência de prática', () => {
  it('o dia é o de São Paulo, não o do servidor', () => {
    expect(diaLocal(new Date('2026-12-22T02:30:00Z'))).toBe('2026-12-21');
    expect(diaLocal(new Date('2026-12-22T03:30:00Z'))).toBe('2026-12-22');
  });
  it('soma dias virando mês e ano', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('conta os dias seguidos até hoje', () => {
    expect(sequencia(['2026-12-20', '2026-12-21', '2026-12-22'], HOJE)).toEqual({ atual: 3, melhor: 3 });
  });
  it('quem ainda não praticou hoje não perdeu a sequência', () => {
    expect(sequencia(['2026-12-20', '2026-12-21'], HOJE)).toEqual({ atual: 2, melhor: 2 });
  });
  it('um dia inteiro sem praticar zera a atual e guarda a melhor', () => {
    expect(sequencia(['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'], HOJE)).toEqual({ atual: 0, melhor: 4 });
    expect(sequencia([], HOJE)).toEqual({ atual: 0, melhor: 0 });
  });
});

describe('revisão espaçada', () => {
  const nova = { intervaloDias: null, revisarEm: null };
  it('a aula concluída volta no dia seguinte', () => {
    expect(proximaRevisao(nova, { nota: 80, hoje: HOJE })).toEqual({ intervaloDias: 1, revisarEm: '2026-12-23' });
  });
  it('aula que não passou ainda não entra na revisão', () => {
    expect(proximaRevisao(nova, { nota: 50, hoje: HOJE })).toEqual(nova);
  });
  it('cada revisão boa no prazo afasta a próxima, até 90 dias', () => {
    let atual = proximaRevisao(nova, { nota: 80, hoje: HOJE });
    const intervalos = [];
    for (let i = 0; i < 7; i++) {
      atual = proximaRevisao(atual, { nota: 80, hoje: atual.revisarEm! });
      intervalos.push(atual.intervaloDias);
    }
    expect(intervalos).toEqual([3, 7, 16, 35, 90, 90, 90]);
  });
  it('repetir antes da hora não adianta a fila', () => {
    const atual = { intervaloDias: 7, revisarEm: '2026-12-25' };
    expect(proximaRevisao(atual, { nota: 95, hoje: HOJE })).toEqual(atual);
  });
  it('nota baixa numa aula já concluída faz ela voltar amanhã', () => {
    expect(proximaRevisao({ intervaloDias: 35, revisarEm: HOJE }, { nota: 40, hoje: HOJE })).toEqual({ intervaloDias: 1, revisarEm: '2026-12-23' });
  });
});

const aula = (id: string, minutos = 5) => ({ id, titulo: `Aula ${id}`, minutos });
const trilhas = [
  { instrumento: 'baixo' as const, modulos: [{ id: 'baixo-1', aulas: [aula('baixo-1-1'), aula('baixo-1-2')] }, { id: 'baixo-2', aulas: [aula('baixo-2-1'), aula('baixo-2-2')] }] },
  { instrumento: 'voz' as const, modulos: [{ id: 'voz-1', aulas: [aula('voz-1-1')] }] },
];
const feita = (aulaId: string, revisarEm = '2027-01-10', melhorNota = 80) => ({ aulaId, concluida: true, tentativas: 1, melhorNota, revisarEm });
const base: DadosDoDia = { hoje: HOJE, meta: 10, minutosFeitos: 0, trilhas, foco: 'baixo', recentes: ['baixo'], niveis: { baixo: 1 }, progresso: [], praticasHoje: [], musicas: [] };
const musica = { igrejaId: 'i', cultoId: 'c', musicaId: 'm', titulo: 'Canção', instrumento: 'baixo' as const, diasAteOCulto: 6, treinadaHoje: false };
const resumo = (d: ReturnType<typeof montarDia>) => d.map((i) => [i.tipo, i.tipo === 'musica' ? i.musicaId : i.aulaId, i.feito]);

describe('plano do dia', () => {
  it('começa pelas aulas do nível da pessoa, até encher a meta', () => {
    expect(resumo(montarDia(base))).toEqual([['aula', 'baixo-1-1', false], ['aula', 'baixo-1-2', false]]);
    expect(resumo(montarDia({ ...base, niveis: { baixo: 2 } }))).toEqual([['aula', 'baixo-2-1', false], ['aula', 'baixo-2-2', false]]);
  });
  it('a aula indicada pela liderança vem primeiro, uma vez só, e some do dia depois da tentativa', () => {
    const indicadas = [{ aulaId: 'baixo-1-2', motivo: 'Ana indicou.' }];
    const itens = montarDia({ ...base, indicadas, musicas: [{ ...musica, diasAteOCulto: 1 }], meta: 30 });
    expect(itens[0]).toMatchObject({ tipo: 'aula', aulaId: 'baixo-1-2', motivo: 'Ana indicou.' });
    expect(itens.filter((x) => x.tipo !== 'musica' && x.aulaId === 'baixo-1-2')).toHaveLength(1);
    const concluida = montarDia({ ...base, indicadas, progresso: [feita('baixo-1-2', '2026-12-20')] });
    expect(resumo(concluida).filter((r) => r[1] === 'baixo-1-2')).toEqual([['revisao', 'baixo-1-2', false]]);
    const tentou = montarDia({ ...base, indicadas, praticasHoje: [{ aulaId: 'baixo-1-2', nota: 40, revisao: false }] });
    expect(resumo(tentou).filter((r) => r[1] === 'baixo-1-2')).toEqual([['aula', 'baixo-1-2', true]]);
    expect(montarDia({ ...base, indicadas: [{ aulaId: 'sumiu-1-1', motivo: '' }] })).toEqual(montarDia(base));
  });

  it('a revisão vencida vem antes da aula nova', () => {
    expect(resumo(montarDia({ ...base, progresso: [feita('baixo-1-1', '2026-12-20')] })))
      .toEqual([['revisao', 'baixo-1-1', false], ['aula', 'baixo-1-2', false]]);
  });
  it('muitas revisões vencidas não tomam o lugar da aula nova', () => {
    const progresso = [feita('baixo-1-1', '2026-12-20'), feita('baixo-1-2', '2026-12-19'), feita('baixo-2-1', HOJE)];
    expect(resumo(montarDia({ ...base, progresso }))).toEqual([['revisao', 'baixo-1-2', false], ['aula', 'baixo-2-2', false]]);
  });
  it('na volta de uma pausa, relembrar vem antes de matéria nova', () => {
    const progresso = [feita('baixo-1-1', '2026-12-01'), feita('baixo-1-2', '2026-12-02')];
    const volta = montarDia({ ...base, progresso, parado: 14 });
    expect(resumo(volta)).toEqual([['revisao', 'baixo-1-1', false], ['revisao', 'baixo-1-2', false]]);
    expect(volta[0]!.motivo).toBe('Para voltar ao ritmo. Você passou com 80.');
    // Pausa curta segue o plano de sempre.
    expect(resumo(montarDia({ ...base, progresso, parado: 13 }))[1]).toEqual(['aula', 'baixo-2-1', false]);
  });
  it('na volta sem o bastante para rever, a aula nova completa a meta', () => {
    expect(resumo(montarDia({ ...base, progresso: [feita('baixo-1-1', '2026-12-01')], parado: 40 }))).toEqual([['revisao', 'baixo-1-1', false], ['aula', 'baixo-1-2', false]]);
    expect(resumo(montarDia({ ...base, parado: 40 }))).toEqual(resumo(montarDia(base)));
  });
  it('na volta, a música do culto e a aula indicada continuam no dia', () => {
    const indicadas = [{ aulaId: 'baixo-2-1', motivo: 'Ana indicou.' }];
    const itens = resumo(montarDia({ ...base, meta: 15, indicadas, musicas: [{ ...musica, diasAteOCulto: 1 }], progresso: [feita('baixo-1-1', '2026-12-01')], parado: 20 }));
    expect(itens).toEqual([['aula', 'baixo-2-1', false], ['musica', 'm', false], ['revisao', 'baixo-1-1', false]]);
  });
  it('não cobra revisão de instrumento que a pessoa largou', () => {
    expect(resumo(montarDia({ ...base, progresso: [feita('voz-1-1', '2026-12-01')] })).flat()).not.toContain('voz-1-1');
  });
  it('a música do culto entra no plano, e passa na frente quando o culto está perto', () => {
    expect(resumo(montarDia({ ...base, musicas: [musica] }))).toEqual([['aula', 'baixo-1-1', false], ['musica', 'm', false]]);
    expect(resumo(montarDia({ ...base, musicas: [{ ...musica, diasAteOCulto: 2 }] }))[0]).toEqual(['musica', 'm', false]);
  });
  describe('aula que a música do culto pede', () => {
    const pede = (...ids: string[]) => ({ ...musica, aulas: ids.map((aulaId) => ({ aulaId, motivo: 'Esta música tem Bm.' })) });
    it('a ordem das músicas: nunca treinada, a que ainda escapa e só então a firme', () => {
    const m = (id: string, ultima: { nota: number; dias: number } | null) => ({ id, ultima });
    const ordem = (dias: number, ...ms: ReturnType<typeof m>[]) => ordemDasMusicas(ms, dias).map((x) => x.id);
    expect(ordem(5, m('firme', { nota: 95, dias: 9 }), m('fraca', { nota: 60, dias: 1 }), m('nova', null))).toEqual(['nova', 'fraca', 'firme']);
    // Entre as que escapam, a mais esquecida, para todas terem vez; no empate, a mais fraca.
    expect(ordem(5, m('ontem', { nota: 50, dias: 1 }), m('b', { nota: 80, dias: 3 }), m('c', { nota: 65, dias: 3 }))).toEqual(['c', 'b', 'ontem']);
  });
  it('música firme descansa três dias, menos na véspera e no dia do culto', () => {
    const firme = { ultima: { nota: 90, dias: 2 } };
    expect(ordemDasMusicas([firme], 5)).toEqual([]);
    expect(ordemDasMusicas([{ ultima: { nota: 90, dias: 3 } }], 5)).toHaveLength(1);
    expect(ordemDasMusicas([firme], 1)).toEqual([firme]);
    // A de hoje fica: é ela que aparece como feita.
    expect(ordemDasMusicas([{ ultima: { nota: 100, dias: 0 } }], 5)).toHaveLength(1);
  });
  it('o motivo diz como a música está', () => {
    const motivo = (ultima: { nota: number; dias: number } | null) => montarDia({ ...base, musicas: [{ ...musica, diasAteOCulto: 2, ultima }] })[0]!.motivo;
    expect(motivo(null)).toBe('Você está na escala em 2 dias e ainda não treinou esta.');
    expect(motivo({ nota: 62, dias: 1 })).toBe('Você está na escala em 2 dias. Da última vez, nota 62.');
    expect(motivo({ nota: 95, dias: 4 })).toBe('Você está na escala em 2 dias. Esta já está firme: é só manter.');
  });
  it('passa na frente da próxima da trilha, uma de cada vez, dizendo a música e o dia', () => {
      const d = montarDia({ ...base, meta: 30, musicas: [pede('baixo-1-2', 'baixo-2-1')] });
      expect(resumo(d).slice(0, 3)).toEqual([['aula', 'baixo-1-2', false], ['musica', 'm', false], ['aula', 'baixo-1-1', false]]);
      expect(d[0]!.motivo).toBe(`Para "${musica.titulo}", no culto em ${musica.diasAteOCulto} dias. Esta música tem Bm.`);
      expect(resumo(d).filter(([, id]) => id === 'baixo-1-2')).toHaveLength(1);
    });
    it('vale até o módulo seguinte ao da pessoa: longe demais, a trilha segue normal', () => {
      const trilhas = [{ ...base.trilhas.find((t) => t.instrumento === 'baixo')! }];
      const [m1, m2] = trilhas[0]!.modulos;
      trilhas[0] = { ...trilhas[0]!, modulos: [m1!, m2!, { ...m2!, id: 'baixo-9', nivel: 3, aulas: [{ ...m2!.aulas[0]!, id: 'baixo-9-1' }] }] } as (typeof trilhas)[number];
      expect(resumo(montarDia({ ...base, trilhas, musicas: [pede('baixo-9-1')] }))[0]).toEqual(['aula', 'baixo-1-1', false]);
      expect(resumo(montarDia({ ...base, trilhas, musicas: [pede('baixo-2-1')] }))[0]).toEqual(['aula', 'baixo-2-1', false]);
    });
    it('não troca o instrumento de hoje nem repete a que já foi tentada', () => {
      expect(resumo(montarDia({ ...base, musicas: [{ ...pede('voz-1-1'), instrumento: 'voz' }] }))[0]).toEqual(['aula', 'baixo-1-1', false]);
      const progresso = [{ aulaId: 'baixo-1-2', concluida: false, tentativas: 1, melhorNota: 50, revisarEm: null }];
      const d = montarDia({ ...base, meta: 30, minutosFeitos: 5, progresso, praticasHoje: [{ aulaId: 'baixo-1-2', nota: 50, revisao: false }], musicas: [pede('baixo-1-2', 'baixo-2-1')] });
      expect(resumo(d).slice(0, 2)).toEqual([['aula', 'baixo-1-2', true], ['aula', 'baixo-1-1', false]]);
    });
  });
  it('quem emperrou numa aula recebe a anterior como reforço', () => {
    const progresso = [feita('baixo-1-1'), { aulaId: 'baixo-1-2', concluida: false, tentativas: 2, melhorNota: 40, revisarEm: null }];
    expect(resumo(montarDia({ ...base, progresso }))).toEqual([['reforco', 'baixo-1-1', false], ['aula', 'baixo-1-2', false]]);
  });
  it('o que já foi feito hoje continua na lista, marcado, e desconta da meta', () => {
    const d = montarDia({ ...base, minutosFeitos: 10, progresso: [feita('baixo-1-1', '2026-12-23')],
      praticasHoje: [{ aulaId: 'baixo-1-1', nota: 80, revisao: false }, { aulaId: 'baixo-1-1', nota: 60, revisao: false }] });
    expect(resumo(d)).toEqual([['aula', 'baixo-1-1', true]]);
    expect(d[0]!.nota).toBe(80);
  });
  it('aula tentada hoje sem passar não libera a seguinte', () => {
    const progresso = [{ aulaId: 'baixo-1-1', concluida: false, tentativas: 1, melhorNota: 50, revisarEm: null }];
    const d = montarDia({ ...base, meta: 30, minutosFeitos: 5, progresso, praticasHoje: [{ aulaId: 'baixo-1-1', nota: 50, revisao: false }] });
    expect(resumo(d)).toEqual([['aula', 'baixo-1-1', true]]);
  });
  it('trilha terminada segue com a revisão mais próxima', () => {
    const progresso = [feita('voz-1-1', '2027-02-01')];
    expect(resumo(montarDia({ ...base, foco: 'voz', recentes: ['voz'], progresso }))).toEqual([['revisao', 'voz-1-1', false]]);
  });
  it('sem instrumento, o plano fica vazio', () => {
    expect(montarDia({ ...base, foco: null, recentes: [], niveis: {} })).toEqual([]);
  });
});

describe('conquistas', () => {
  const nada = { progresso: [], trilhas, melhorSequencia: 0, notasCem: 0, musicasInteiras: 0, revisoes: 0 };
  it('mostra quanto falta e só marca o que foi alcançado', () => {
    const lista = conquistas({ ...nada, progresso: [feita('baixo-1-1'), feita('baixo-1-2')], melhorSequencia: 4 });
    const por = Object.fromEntries(lista.map((c) => [c.id, c]));
    expect(por['primeira-aula']).toMatchObject({ atual: 1, alvo: 1, ganha: true });
    expect(por['modulo-1']).toMatchObject({ ganha: true });
    expect(por['sequencia-3']).toMatchObject({ atual: 3, alvo: 3, ganha: true });
    expect(por['sequencia-7']).toMatchObject({ atual: 4, alvo: 7, ganha: false });
    expect(por['musica-inteira']).toMatchObject({ atual: 0, ganha: false });
  });
  it('módulo novo no fim da trilha não tira a conquista de quem já tinha', () => {
    const modulo = (n: number) => ({ id: `violao-${n}`, aulas: [{ id: `violao-${n}-1`, titulo: '', minutos: 5 }] });
    const quatro = [{ instrumento: 'violao' as const, modulos: [1, 2, 3, 4].map(modulo) }];
    const ganha = (n: number) => conquistas({ ...nada, trilhas: quatro, progresso: [1, 2, 3, 4].slice(0, n).map((i) => feita(`violao-${i}-1`)) })
      .filter((c) => c.ganha && ['trilha-1', 'no-culto'].includes(c.id)).map((c) => c.id);
    expect([ganha(2), ganha(3), ganha(4)]).toEqual([[], ['trilha-1'], ['trilha-1', 'no-culto']]);
    const cinco = [{ instrumento: 'violao' as const, modulos: [1, 2, 3, 4, 5].map(modulo) }];
    const com = (n: number) => conquistas({ ...nada, trilhas: cinco, progresso: [1, 2, 3, 4, 5].slice(0, n).map((i) => feita(`violao-${i}-1`)) })
      .filter((c) => c.ganha && ['no-culto', 'com-a-banda'].includes(c.id)).map((c) => c.id);
    expect([com(4), com(5)]).toEqual([['no-culto'], ['no-culto', 'com-a-banda']]);
  });
  it('a trilha inteira vale os sete primeiros módulos, e um oitavo não a tira', () => {
    const modulo = (n: number) => ({ id: `violao-${n}`, aulas: [{ id: `violao-${n}-1`, titulo: '', minutos: 5 }] });
    const inteira = (modulos: number, feitos: number) => conquistas({ ...nada,
      trilhas: [{ instrumento: 'violao', modulos: Array.from({ length: modulos }, (_, i) => modulo(i + 1)) }],
      progresso: Array.from({ length: feitos }, (_, i) => feita(`violao-${i + 1}-1`)) }).find((c) => c.id === 'trilha-inteira')?.ganha;
    expect([inteira(7, 6), inteira(7, 7), inteira(8, 7)]).toEqual([false, true, true]);
    // Trilha curta não vale como inteira.
    expect(inteira(5, 5)).toBe(false);
  });
  it('ids não se repetem e ninguém começa com conquista', () => {
    const lista = conquistas(nada);
    expect(new Set(lista.map((c) => c.id)).size).toBe(lista.length);
    expect(lista.some((c) => c.ganha)).toBe(false);
  });
});
