import type { Batida, Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { andamentoDaBatida, batidasDaMusica, exercicioDaBatida, fraseDoCombinado, partesDaBatida, partesDoExercicio, porAndamento, serveNaMusica, sonsDaBatida, sonsDoCompassoDaBatida, sonsDoExemplo, suaVez, trocasDaBatida, ultimoCompasso } from './batidas';

const base = { nome: 'x', quando: 'y', bpmDe: 60, bpmAte: 120, compasso: '4/4' as const, tempos: 4 };
const mao: Batida = { ...base, id: 'mao', instrumentos: ['violao'], golpes: [{ tempo: 0, sentido: 'baixo' }, { tempo: 1.5, sentido: 'cima' }] };
const levada: Batida = { ...base, id: 'bateria', instrumentos: ['bateria'], golpes: [{ tempo: 0, peca: 'bumbo' }, { tempo: 2, peca: 'caixa' }] };
const seis: Batida = { ...mao, id: 'seis', compasso: '6/8', tempos: 2, bpmDe: 40, bpmAte: 80 };

describe('batidas', () => {
  it('vira um exercício de quatro compassos no andamento pedido', () => {
    const ex = exercicioDaBatida(mao, 80);
    expect(ex).toMatchObject({ tipo: 'batida', bpm: 80, compasso: '4/4', tempos: 16 });
    expect(ex.golpes.map((g) => g.tempo)).toEqual([0, 1.5, 4, 5.5, 8, 9.5, 12, 13.5]);
    expect(exercicioDaBatida(seis, 56)).toMatchObject({ compasso: '6/8', tempos: 8 });
    expect(exercicioDaBatida(levada, 80)).toMatchObject({ tipo: 'levada', golpes: expect.arrayContaining([{ tempo: 6, peca: 'caixa' }]) });
  });
  it('fora do andamento dela, treina no mais perto em que funciona', () => {
    expect([40, 90, 200].map((bpm) => andamentoDaBatida(mao, bpm))).toEqual([60, 90, 120]);
  });
  it('separa as que servem para o andamento, sem mudar a ordem', () => {
    const rapida = { ...mao, id: 'rapida', bpmDe: 95 };
    const lenta = { ...mao, id: 'lenta', bpmAte: 72 };
    const { servem, outras } = porAndamento([lenta, mao, rapida], 80);
    expect([servem.map((b) => b.id), outras.map((b) => b.id)]).toEqual([['mao'], ['lenta', 'rapida']]);
  });
  it('para ouvir, toca dois compassos, com um toque leve em cada tempo nas cordas', () => {
    const sons = sonsDaBatida(mao, 'violao', 60);
    expect(sons.filter((s) => 'peca' in s).map((s) => s.em)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const notas = sons.flatMap((s) => ('nota' in s ? [s] : []));
    // Para baixo soa o acorde todo, do grave ao agudo; para cima, só as cordas finas, do agudo ao grave.
    const desce = notas.filter((s) => s.em < 1), sobe = notas.filter((s) => s.em >= 1.5 && s.em < 2);
    expect(desce.map((s) => s.nota)).toEqual([...desce.map((s) => s.nota)].sort((a, b) => a - b));
    expect(sobe.map((s) => s.nota)).toEqual([...sobe.map((s) => s.nota)].sort((a, b) => b - a));
    expect(sobe.length).toBeLessThan(desce.length);
    expect(sonsDaBatida(mao, 'baixo', 60).filter((s) => 'nota' in s && s.em < 1)).toHaveLength(1);
  });
  it('cada nota para quando chega a próxima batida, e a bateria toca só as peças dela', () => {
    const notas = sonsDaBatida(mao, 'baixo', 60).flatMap((s) => ('nota' in s ? [[s.em, s.dura]] : []));
    expect(notas).toEqual([[0, 1.5], [1.5, 2.5], [4, 1.5], [5.5, 2.5]]);
    expect(sonsDaBatida(levada, 'bateria', 120).map((s) => ('peca' in s ? [s.peca, s.em] : null))).toEqual([['bumbo', 0], ['caixa', 1], ['bumbo', 2], ['caixa', 3]]);
  });
  it('do treino da música, leva o instrumento, o compasso e o andamento; sem algum deles, não oferece', () => {
    const t = { musicaId: 'm1', titulo: 'Canção', instrumento: 'violao' as const, compasso: '12/8', bpm: 50 };
    expect(batidasDaMusica(t)).toEqual({ instrumento: 'violao', compasso: '6/8', bpm: 50, musica: 'Canção', musicaId: 'm1' });
    expect(batidasDaMusica({ ...t, compasso: null })).toMatchObject({ compasso: '4/4' });
    expect(batidasDaMusica({ ...t, compasso: '5/4' })).toBeNull();
    expect(batidasDaMusica({ ...t, instrumento: 'voz' })).toBeNull();
    expect(batidasDaMusica({ ...t, bpm: null })).toBeNull();
  });
  it('só oferece usar na música a batida do compasso e do andamento dela', () => {
    const musica = { compasso: '4/4', bpm: '80' };
    expect(serveNaMusica(mao, musica)).toBe(true);
    expect(serveNaMusica(mao, { ...musica, compasso: '3/4' })).toBe(false);
    expect(serveNaMusica({ ...mao, bpmDe: 95 }, musica)).toBe(false);
    expect(serveNaMusica(mao, {})).toBe(false);
  });
  it('batida de vários compassos mostra o último, que é onde está a virada', () => {
    expect(ultimoCompasso(mao)).toBe(0);
    expect(ultimoCompasso({ ...levada, tempos: 16 })).toBe(3);
    expect(ultimoCompasso({ ...seis, tempos: 8 })).toBe(3);
  });
});

describe('voltar de uma batida escolhida', () => {
  const minha = { id: 'mao', nome: 'Minha' };
  const daBanda = { id: 'banda', nome: 'Da banda' };
  const t = { instrumento: 'violao' as const, batida: null, batidaDaIgreja: null };
  it('sem escolha de ninguém, não há o que desfazer', () => {
    expect(trocasDaBatida(t, null)).toEqual([]);
  });
  it('só com a minha, volta para a comum', () => {
    expect(trocasDaBatida({ ...t, batida: minha }, 'mao')).toEqual([{ titulo: 'Voltar para a batida comum', id: null }]);
    expect(trocasDaBatida({ ...t, instrumento: 'bateria' }, 'nao-serve')).toEqual([{ titulo: 'Voltar para a levada comum', id: null }]);
  });
  it('com a combinada em uso, a comum vira uma escolha minha', () => {
    expect(trocasDaBatida({ ...t, batida: daBanda, batidaDaIgreja: daBanda }, null)).toEqual([{ titulo: 'Usar a batida comum', id: 'comum' }]);
  });
  it('fora da combinada, oferece voltar para ela', () => {
    const volta = { titulo: 'Usar a combinada com a banda: Da banda', id: null };
    expect(trocasDaBatida({ ...t, batidaDaIgreja: daBanda }, 'comum')).toEqual([volta]);
    expect(trocasDaBatida({ ...t, batida: minha, batidaDaIgreja: daBanda }, 'mao')).toEqual([volta, { titulo: 'Usar a batida comum', id: 'comum' }]);
  });
});

it('conta numa frase o que cada instrumento combinou', () => {
  const de = (instrumento: 'bateria' | 'violao' | 'baixo', nome: string) => ({ instrumento, batida: { id: nome, nome } });
  expect(fraseDoCombinado([])).toBeNull();
  expect(fraseDoCombinado([de('bateria', 'Meio tempo')])).toBe('Combinado com a banda: bateria em “Meio tempo”.');
  expect(fraseDoCombinado([de('baixo', 'Que empurra'), de('bateria', 'Meio tempo'), de('violao', 'Louvor')]))
    .toBe('Combinado com a banda: bateria em “Meio tempo”, violão em “Louvor” e baixo em “Que empurra”.');
});

describe('treinar por partes', () => {
  const G = (texto: string): Batida['golpes'] => texto.split(' ').map((x) => ({ tempo: Number(x.slice(1)), peca: ({ H: 'chimbal', P: 'prato', B: 'bumbo', C: 'caixa' } as const)[x[0] as 'H']! }));
  const basica: Batida = { ...levada, golpes: G('H0 B0 H1 C1 H2 B2 H3 C3') };
  const so = (b: Batida) => b.golpes.map((g) => `${g.peca!.slice(0, 2)}${g.tempo}`).join(' ');

  it('começa pela mão que marca o tempo, junta o bumbo e termina com a levada inteira', () => {
    const partes = partesDaBatida(basica);
    expect(partes.map((x) => x.rotulo)).toEqual(['Só o chimbal', 'Com o bumbo', 'Inteira']);
    expect(partes.map((x) => so(x.batida))).toEqual(['ch0 ch1 ch2 ch3', 'ch0 bu0 ch1 ch2 bu2 ch3', so(basica)]);
    expect(partes.at(-1)!.batida).toBe(basica);
  });
  it('quando a mão está no prato, o nome da primeira parte é o prato', () => {
    expect(partesDaBatida({ ...basica, golpes: G('P0 B0 P1 C1') }).map((x) => x.rotulo)).toEqual(['Só o prato', 'Com o bumbo', 'Inteira']);
  });
  it('com só duas peças, são duas partes', () => {
    expect(partesDaBatida({ ...basica, golpes: G('H0 H1 C1') }).map((x) => x.rotulo)).toEqual(['Só o chimbal', 'Inteira']);
  });
  it('com virada, treina a levada, depois o compasso da virada e depois tudo', () => {
    const virada: Batida = { ...basica, tempos: 16, golpes: G('P0 B0 C1 H4 B4 C5 H8 B8 C9 H12 C14 C15') };
    const partes = partesDaBatida(virada);
    expect(partes.map((x) => x.rotulo)).toEqual(['Só a levada', 'Só a virada', 'Inteira']);
    expect(partes.map((x) => x.batida.tempos)).toEqual([4, 4, 16]);
    expect(partes.slice(0, 2).map((x) => so(x.batida))).toEqual(['ch0 bu0 ca1', 'ch0 ca2 ca3']);
    expect(exercicioDaBatida(partes[1]!.batida, 80).tempos).toBe(16);
  });
  it('batida das cordas e levada de uma peça só não se dividem', () => {
    expect(partesDaBatida(mao)).toEqual([]);
    expect(partesDaBatida({ ...basica, golpes: G('B0 B2') })).toEqual([]);
  });
});

describe('a levada de uma aula ou de uma música, por partes', () => {
  const PECAS = { H: 'chimbal', P: 'prato', B: 'bumbo', C: 'caixa' } as const;
  const aula = (compassos: string[], compasso: '4/4' | '6/8' = '4/4', porTempo = 2): Exercicio => {
    const passos = compassos.flatMap((c) => c.split(' '));
    return {
      id: 'b', tipo: 'levada', instrucao: 'Agora na música.', bpm: 76, compasso, tempos: passos.length / porTempo,
      golpes: passos.flatMap((p, i) => (p === '.' ? [] : [...p].map((x) => ({ tempo: i / porTempo, peca: PECAS[x as 'H'] })))),
    };
  };
  const BASICA = 'HB H HC H HB H HC H';

  it('mantém o andamento e o tamanho, muda a instrução e deixa a inteira de fora', () => {
    const partes = partesDoExercicio(aula([BASICA, BASICA]));
    expect(partes.map((p) => p.rotulo)).toEqual(['Só o chimbal', 'Com o bumbo']);
    expect(partes[0]!.ex).toMatchObject({ tipo: 'levada', bpm: 76, tempos: 8, compasso: '4/4' });
    expect(partes[0]!.ex.instrucao).not.toBe('Agora na música.');
    expect(partes.map((p) => p.ex.golpes.length)).toEqual([16, 20]);
  });
  it('sem uma das outras peças, sobra só a parte da mão', () => {
    expect(partesDoExercicio(aula(['HB . . H . .'], '6/8', 3)).map((p) => p.rotulo)).toEqual(['Só o chimbal']);
  });
  it('com chimbal e prato na mesma mão, a primeira parte fala dos dois', () => {
    expect(partesDoExercicio(aula(['PB H HC H HB H HC H', BASICA]))[0]!.rotulo).toBe('Só a mão');
  });
  it('não divide quando a mão some num compasso inteiro, como numa virada só de caixa e bumbo', () => {
    expect(partesDoExercicio(aula([BASICA, 'CB C C CB C C B C']))).toEqual([]);
    expect(partesDoExercicio(aula(['B . C . B . C .']))).toEqual([]);
  });
  it('só vale para levada', () => {
    expect(partesDoExercicio(exercicioDaBatida(mao, 80))).toEqual([]);
  });
  it('o exemplo de um exercício toca o que está escrito, no andamento dele, do começo ao fim', () => {
    const ex = { id: 'e', instrucao: '', bpm: 120, tempos: 4 };
    const levadaEx: Exercicio = { ...ex, tipo: 'levada', golpes: [{ tempo: 0, peca: 'bumbo' }, { tempo: 1.5, peca: 'caixa' }] };
    expect(sonsDoExemplo(levadaEx).map((s) => ('peca' in s ? [s.peca, s.em] : null))).toEqual([['bumbo', 0], ['caixa', 0.75]]);
    // Com a mão subindo, soa como acorde; só com a mão descendo, como uma nota por golpe.
    const notas = (e: Exercicio & { tipo: 'batida' | 'acompanhar' }) => sonsDoExemplo(e).filter((s) => 'nota' in s);
    expect(notas({ ...ex, tipo: 'batida', golpes: [{ tempo: 0, sentido: 'baixo' }, { tempo: 1, sentido: 'cima' }] })).toHaveLength(9);
    expect(notas({ ...ex, tipo: 'batida', golpes: [{ tempo: 0, sentido: 'baixo' }, { tempo: 2, sentido: 'baixo' }] }).map((s) => [s.em, 'dura' in s && s.dura])).toEqual([[0, 1], [1, 1]]);
    // No teclado, cada acorde dura até o seguinte, e o chimbal marca os tempos.
    const teclado = { ...ex, tipo: 'acompanhar' as const, acordes: [{ nome: 'C', notas: [60, 64, 67], tempo: 0 }, { nome: 'G', notas: [55, 59], tempo: 2 }] };
    expect(notas(teclado).map((s) => ['nota' in s && s.nota, s.em, 'dura' in s && s.dura])).toEqual([[60, 0, 1], [64, 0, 1], [67, 0, 1], [55, 1, 1], [59, 1, 1]]);
    expect(sonsDoExemplo(teclado).filter((s) => 'peca' in s)).toHaveLength(4);
  });
});

describe('tocar junto, sem parar', () => {
  // Dois compassos: bumbo no primeiro, caixa no segundo.
  const dois: Batida = { ...levada, tempos: 8, golpes: [{ tempo: 0, peca: 'bumbo' }, { tempo: 5, peca: 'caixa' }] };
  const pecas = (sons: ReturnType<typeof sonsDaBatida>) => sons.map((s) => ('peca' in s ? [s.peca, s.em] : ['nota', s.em]));
  it('cada compasso traz só os golpes dele, contados do começo dele, e o desenho recomeça', () => {
    const c = (n: number) => pecas(sonsDoCompassoDaBatida(dois, 'bateria', 60, n, 'exemplo'));
    expect([c(0), c(1), c(2)]).toEqual([[['bumbo', 0]], [['caixa', 1]], [['bumbo', 0]]]);
  });
  it('revezando, o app toca duas vezes, espera duas e marca só o tempo na vez da pessoa', () => {
    expect([0, 1, 2, 3, 4].map((n) => suaVez(mao, 'revezar', n))).toEqual([false, false, true, true, false]);
    // Com virada, o desenho inteiro é de um só de cada vez.
    const comVirada = { ...levada, tempos: 16 };
    expect([0, 3, 4, 7, 8].map((n) => suaVez(comVirada, 'revezar', n))).toEqual([false, false, true, true, false]);
    expect(pecas(sonsDoCompassoDaBatida(mao, 'violao', 60, 2, 'revezar'))).toEqual([['chimbal', 0], ['chimbal', 1], ['chimbal', 2], ['chimbal', 3]]);
  });
  it('só com o pulso é sempre a vez da pessoa; com o exemplo, ela toca por cima', () => {
    expect([suaVez(mao, 'pulso', 0), suaVez(mao, 'exemplo', 2)]).toEqual([true, false]);
    expect(sonsDoCompassoDaBatida(seis, 'violao', 60, 0, 'pulso')).toHaveLength(2);
  });
});
