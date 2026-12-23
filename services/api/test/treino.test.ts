import { randomUUID } from 'node:crypto';
import { Exercicio, InstrumentoEnsino, Treino } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { acordesNoTom, montarMusica, montarTreino, partesNoTom } from '../src/conteudo/treino.js';
import { BATIDAS, batidaQueServe } from '../src/conteudo/batidas.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

type Tipo<T extends Exercicio['tipo']> = Extract<Exercicio, { tipo: T }>;
const dados = { tom: 'G', bpm: 100, compasso: '4/4' };
const achar = <T extends Exercicio['tipo']>(t: { exercicios: Exercicio[] }, tipo: T) =>
  t.exercicios.filter((e) => e.tipo === tipo) as Tipo<T>[];
const acordesDe = (tom: string) => achar(montarTreino('teclado', { ...dados, tom }), 'progressao')[0]!.acordes.map((a) => a.nome);

describe('montar o treino da música', () => {
  it('usa os acordes do tom, com o nome escrito do jeito certo', () => {
    expect(acordesDe('G')).toEqual(['G', 'D', 'Em', 'C']);
    expect(acordesDe('B')).toEqual(['B', 'F#', 'G#m', 'E']);
    expect(acordesDe('Eb')).toEqual(['Eb', 'Bb', 'Cm', 'Ab']);
    expect(acordesDe('Am')).toEqual(['Am', 'F', 'C', 'G']);
    expect(acordesDe('F#m')).toEqual(['F#m', 'D', 'A', 'E']);
    expect(acordesDe('Gm')).toEqual(['Gm', 'Eb', 'Bb', 'F']);
  });

  it('no teclado, cada acorde tem as três notas certas', () => {
    const [p] = achar(montarTreino('teclado', { ...dados, tom: 'Bb' }), 'progressao');
    expect(p!.acordes.map((a) => new Set(a.notas.map((n) => n % 12)))).toEqual(
      [new Set([10, 2, 5]), new Set([5, 9, 0]), new Set([7, 10, 2]), new Set([3, 7, 10])]);
  });

  it('no violão, toda forma soa exatamente o acorde, em qualquer tom', () => {
    const terca: Record<string, number> = { '': 4, m: 3 };
    const nota: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
    for (const raiz of Object.keys(nota)) {
      for (const tom of [raiz, `${raiz}m`]) {
        const [c] = achar(montarTreino('violao', { ...dados, tom }), 'cifras');
        for (const a of c!.acordes) {
          const [, r, m] = /^([A-G][#b]?)(m?)$/.exec(a.nome)!;
          const soam = a.casas.flatMap((casa, i) => (casa === null ? [] : [(c!.afinacao[i]! + casa) % 12]));
          expect(new Set(soam), `${tom}: ${a.nome}`).toEqual(new Set([0, terca[m!]!, 7].map((x) => (nota[r!]! + x) % 12)));
        }
      }
    }
  });

  it('no baixo, as fundamentais dos acordes do tom', () => {
    const [c] = achar(montarTreino('baixo', dados), 'cordas');
    expect(c!.notas).toEqual([{ corda: 4, casa: 3 }, { corda: 3, casa: 5 }, { corda: 4, casa: 0 }, { corda: 3, casa: 3 }]);
  });

  it('começa devagar e termina no andamento da música', () => {
    for (const [instrumento, tipo] of [['violao', 'batida'], ['baixo', 'batida'], ['bateria', 'levada'], ['teclado', 'acompanhar']] as const) {
      expect(achar(montarTreino(instrumento, dados), tipo).map((e) => e.bpm), instrumento).toEqual([70, 100]);
    }
  });

  it('todo compasso aceito fecha em compassos inteiros, sem golpe fora', () => {
    const tempos: Record<string, number> = { '4/4': 4, '3/4': 3, '2/4': 2, '5/4': 5, '6/8': 2, '12/8': 4 };
    for (const [compasso, n] of Object.entries(tempos)) {
      for (const instrumento of ['violao', 'baixo', 'bateria', 'teclado'] as const) {
        const e = montarTreino(instrumento, { ...dados, compasso }).exercicios.at(-1)!;
        if (e.tipo !== 'batida' && e.tipo !== 'levada' && e.tipo !== 'acompanhar') throw new Error(`${instrumento}: ${e.tipo}`);
        expect(e.compasso).toBe(compasso);
        expect(e.tempos % n, `${instrumento} ${compasso}`).toBe(0);
        const golpes = e.tipo === 'acompanhar' ? e.acordes : e.golpes;
        expect(golpes.some((g) => g.tempo === 0)).toBe(true);
        expect(golpes.every((g) => g.tempo < e.tempos)).toBe(true);
      }
    }
  });

  it('em música muito rápida, só o tempo principal', () => {
    const [, rapido] = achar(montarTreino('violao', { ...dados, bpm: 150 }), 'batida');
    expect(rapido!.golpes.every((g) => Number.isInteger(g.tempo))).toBe(true);
  });

  it('no canto, a segunda voz fica uma terça acima da melodia, dentro do tom', () => {
    const t = montarTreino('voz', { ...dados, tom: 'Am' });
    const segunda = achar(t, 'cantar').find((e) => e.melodia)!;
    const escala = new Set([9, 11, 0, 2, 4, 5, 7]);
    segunda.notas.forEach((n, i) => {
      expect([3, 4]).toContain(n - segunda.melodia![i]!);
      expect(escala.has(n % 12)).toBe(true);
    });
  });

  it('sem tom, sem BPM ou com compasso torto, avisa e monta o que dá', () => {
    const semTom = montarTreino('teclado', { ...dados, tom: null });
    expect(semTom.exercicios).toEqual([]);
    expect(semTom.avisos.join(' ')).toContain('tom');
    const semBpm = montarTreino('violao', { ...dados, bpm: null });
    expect(semBpm.exercicios.map((e) => e.tipo)).toEqual(['cifras']);
    expect(semBpm.avisos.join(' ')).toContain('BPM');
    const torto = montarTreino('bateria', { ...dados, compasso: '7/8' });
    expect(torto.exercicios).toEqual([]);
    expect(torto.avisos.join(' ')).toContain('7/8');
    expect(montarTreino('bateria', { ...dados, tom: null }).avisos).toEqual([]);
    expect(montarTreino('bateria', { ...dados, compasso: null }).avisos.join(' ')).toContain('4/4');
  });

  it('deixa claro que os acordes não são a cifra da música', () => {
    expect(montarTreino('violao', dados).avisos.join(' ')).toContain('não são a cifra');
  });

  it('com a cifra da igreja, usa os acordes dela, na forma simples e na ordem', () => {
    const t = montarTreino('teclado', { ...dados, cifra: ['C9', 'G/B', 'Am7', 'C9', 'D7sus4', 'F#m7(b5)', 'Bm'] });
    expect(achar(t, 'progressao')[0]!.acordes.map((a) => a.nome)).toEqual(['C', 'G', 'Am', 'Bm']);
    expect(achar(t, 'acompanhar').at(-1)!.tempos).toBe(16);
    expect(t.avisos.join(' ')).toContain('cifra da igreja');
    expect(t.avisos.join(' ')).not.toContain('mais comuns');
    t.exercicios.forEach((e) => Exercicio.parse(e));
  });

  it('no baixo, a inversão manda: G/B pede o Si', () => {
    const [c] = achar(montarTreino('baixo', { ...dados, cifra: ['G', 'G/B', 'C'] }), 'cordas');
    expect(c!.notas.map((n) => (c!.afinacao[4 - n.corda]! + n.casa) % 12)).toEqual([7, 11, 0]);
  });

  it('cifra com muitos acordes fica com os seis mais tocados', () => {
    const cifra = ['Db', 'G', 'D', 'Em', 'C', 'Am', 'Bm', 'G', 'D', 'Em', 'C', 'Am', 'Bm'];
    expect(achar(montarTreino('violao', { ...dados, cifra }), 'cifras')[0]!.acordes.map((a) => a.nome)).toEqual(['G', 'D', 'Em', 'C', 'Am', 'Bm']);
  });

  it('cifra com um acorde só não vira treino: volta para os do tom', () => {
    expect(achar(montarTreino('violao', { ...dados, cifra: ['G', 'G'] }), 'cifras')[0]!.acordes).toHaveLength(4);
  });

  it('leva a cifra para o tom do culto; se não dá para saber de quanto subir, não chuta', () => {
    const conteudo = '[Verso]\nG   D/F#\nla la\n[Refrão]\nEm7';
    expect(acordesNoTom({ conteudo, tom: 'G' }, 'Bb')).toEqual(['Bb', 'F/A', 'Gm7']);
    expect(acordesNoTom({ conteudo, tom: 'G' }, 'G')).toEqual(['G', 'D/F#', 'Em7']);
    expect(acordesNoTom({ conteudo, tom: null }, 'G')).toBeNull();
    expect(acordesNoTom({ conteudo, tom: 'Em' }, 'G')).toBeNull();
    expect(acordesNoTom({ conteudo: null, tom: 'G' }, 'G')).toBeNull();
  });

  it('os exercícios seguem o contrato e não repetem id', () => {
    for (const i of InstrumentoEnsino.options) {
      const { exercicios } = montarTreino(i, dados);
      exercicios.forEach((e) => Exercicio.parse(e));
      expect(new Set(exercicios.map((e) => e.id)).size).toBe(exercicios.length);
    }
  });
});

describe('com a batida que a pessoa escolheu', () => {
  const batida = (id: string) => BATIDAS.find((b) => b.id === id)!;

  it('só vale no instrumento, no compasso e no andamento dela', () => {
    expect(batidaQueServe('bateria-prato', 'bateria', dados)?.id).toBe('bateria-prato');
    expect(batidaQueServe('bateria-prato', 'violao', dados)).toBeNull();
    expect(batidaQueServe('bateria-prato', 'bateria', { ...dados, compasso: '3/4' })).toBeNull();
    expect(batidaQueServe('bateria-chimbal-fino', 'bateria', dados)).toBeNull();
    expect(batidaQueServe('bateria-prato', 'bateria', { ...dados, bpm: null })).toBeNull();
    expect(batidaQueServe('bateria-prato', 'bateria', { ...dados, compasso: '2/4' })?.id).toBe('bateria-prato');
    expect(batidaQueServe('nao-existe', 'bateria', dados)).toBeNull();
  });

  it('os exercícios no tempo usam o desenho dela, devagar e no andamento, e dizem o nome', () => {
    const t = montarTreino('violao', { ...dados, batida: batida('mao-louvor') });
    const [devagar, normal] = achar(t, 'batida');
    expect([devagar!.bpm, normal!.bpm]).toEqual([70, 100]);
    expect(normal!.instrucao).toContain('Passa por cima do 3');
    expect(normal!.tempos).toBe(16);
    expect(normal!.golpes.filter((g) => g.tempo < 4).map((g) => g.tempo)).toEqual([0, 1, 1.5, 2.5, 3, 3.5]);
    expect(normal!.golpes).toHaveLength(24);
    t.exercicios.forEach((e) => Exercicio.parse(e));
  });

  it('toda batida que serve cabe inteira no exercício, em qualquer compasso', () => {
    for (const compasso of ['4/4', '2/4', '3/4', '6/8', '12/8']) for (const b of BATIDAS) for (const i of b.instrumentos) {
      const serve = batidaQueServe(b.id, i, { bpm: b.bpmDe, compasso });
      if (!serve) continue;
      const e = montarTreino(i, { tom: 'G', bpm: b.bpmDe, compasso, batida: serve }).exercicios.at(-1)! as Tipo<'batida'>;
      Exercicio.parse(e);
      expect(e.golpes.length * b.tempos, `${b.id} ${compasso}`).toBe(b.golpes.length * e.tempos);
    }
  });

  it('na música inteira da bateria, o desenho recomeça em cada parte', () => {
    const mapa = [{ parte: 'Verso', vezes: 1, compassos: 3 }, { parte: 'Refrão', vezes: 1, compassos: 2 }];
    const m = montarMusica('bateria', { ...dados, compasso: '2/4', mapa, batida: batida('bateria-meio-tempo') }).musicaInteira as Tipo<'musica'>;
    const de = (peca: string) => m.golpes.filter((g) => g.peca === peca).map((g) => g.tempo);
    // Verso de 0 a 6, refrão de 6 a 10: bumbo no 1 do desenho, caixa no 3.
    expect(de('bumbo')).toEqual([0, 4, 6]);
    expect(de('caixa')).toEqual([2, 8]);
    Exercicio.parse(m);
  });

  it('nas cordas, a música inteira confere a batida escolhida; sem escolha, só o tempo 1', () => {
    const mapa = [{ parte: 'Verso', vezes: 1, compassos: 2 }];
    const m = montarMusica('violao', { ...dados, mapa, batida: batida('mao-louvor') }).musicaInteira as Tipo<'musica'>;
    expect(m.golpes.filter((g) => g.tempo >= 4)).toEqual([[4, 'baixo'], [5, 'baixo'], [5.5, 'cima'], [6.5, 'cima'], [7, 'baixo'], [7.5, 'cima']].map(([tempo, sentido]) => ({ tempo, sentido })));
    expect(m.instrucao).toContain('Passa por cima do 3');
    Exercicio.parse(m);
    expect((montarMusica('violao', { ...dados, mapa }).musicaInteira as Tipo<'musica'>).golpes).toEqual([{ tempo: 0 }, { tempo: 4 }]);
  });
});

describe('montar a música inteira', () => {
  const mapa = [{ parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 2, compassos: 4, observacao: 'todos' }];
  const musica = (i: InstrumentoEnsino, d: Partial<typeof dados> & { mapa?: Parameters<typeof montarMusica>[1]['mapa'] } = {}) => montarMusica(i, { ...dados, mapa, ...d });

  it('segue o mapa na ordem, com as repetições em separado', () => {
    const { musicaInteira } = musica('violao');
    expect(musicaInteira).toMatchObject({ tipo: 'musica', bpm: 100, compasso: '4/4', tempos: 64, partes: [
      { nome: 'Verso', tempo: 0, compassos: 8 },
      { nome: 'Refrão (1 de 2)', tempo: 32, compassos: 4, observacao: 'todos' },
      { nome: 'Refrão (2 de 2)', tempo: 48, compassos: 4, observacao: 'todos' },
    ] });
    Exercicio.parse(musicaInteira);
  });

  it('conta o primeiro tempo de cada compasso; na bateria, a levada inteira', () => {
    expect((musica('violao', { compasso: '6/8' }).musicaInteira as Tipo<'musica'>).golpes.map((g) => g.tempo)).toEqual(Array.from({ length: 16 }, (_, i) => i * 2));
    const bateria = musica('bateria').musicaInteira as Tipo<'musica'>;
    expect(bateria.golpes.filter((g) => g.peca === 'caixa')).toHaveLength(32);
    expect(bateria.golpes.every((g) => g.peca && g.tempo < 64)).toBe(true);
  });

  it('no canto, leva o mapa e as notas do tom, sem melodia', () => {
    const { musicaInteira } = musica('voz', { tom: 'D' });
    expect(musicaInteira).toMatchObject({ tipo: 'musica-canto', tom: 'D', tonica: 50, tempos: 64 });
    const canto = Exercicio.parse(musicaInteira) as Tipo<'musica-canto'>;
    expect(canto.partes).toHaveLength(3);
    expect(new Set(canto.escala)).toEqual(new Set([2, 4, 6, 7, 9, 11, 1]));
  });

  it('no tom menor, aceita também a sétima maior, comum no acorde que prepara a volta', () => {
    const canto = musica('voz', { tom: 'Am' }).musicaInteira as Tipo<'musica-canto'>;
    expect(new Set(canto.escala)).toEqual(new Set([9, 11, 0, 2, 4, 5, 7, 8]));
  });

  describe('acordes da cifra em cada parte', () => {
    const secao = (parte: string | null, ...acordes: string[]) => ({ parte, acordes });
    const acordes = (nomes: string[], cifra: ReturnType<typeof secao>[], i: InstrumentoEnsino = 'violao') =>
      (montarMusica(i, { ...dados, cifra, mapa: nomes.map((parte) => ({ parte, vezes: 1, compassos: 2 })) }).musicaInteira as Tipo<'musica'>).partes.map((p) => p.acordes);

    it('casa pelo nome, sem ligar para acento, maiúscula ou "2x"', () => {
      expect(acordes(['Verso', 'Refrão'], [secao('VERSO', 'G', 'D/F#'), secao('Refrao 2x:', 'C', 'C', 'G')])).toEqual([['G', 'D/F#'], ['C', 'G']]);
    });

    it('sem número no mapa, a segunda vez da parte pega a segunda da cifra', () => {
      expect(acordes(['Verso', 'Refrão', 'Verso'], [secao('Verso 1', 'G'), secao('Verso 2', 'Em'), secao('Refrão', 'C')])).toEqual([['G'], ['C'], ['Em']]);
      expect(acordes(['Refrão', 'Refrão'], [secao('Refrão', 'C')])).toEqual([['C'], ['C']]);
      expect(acordes(['Verso 2'], [secao('Verso', 'G')])).toEqual([['G']]);
    });

    it('parte que a cifra não tem fica sem acorde, em vez de chutar', () => {
      expect(acordes(['Ponte', 'Verso 3'], [secao(null, 'G'), secao('Verso 1', 'G'), secao('Verso 2', 'Em')])).toEqual([undefined, undefined]);
    });

    it('quem canta também recebe os acordes, para achar a voz de apoio', () => {
      expect(acordes(['Verso'], [secao('Verso', 'G', 'C')], 'voz')).toEqual([['G', 'C']]);
    });

    it('bateria não precisa de acorde, e a cifra muda para o tom do culto', () => {
      expect(acordes(['Verso'], [secao('Verso', 'G')], 'bateria')).toEqual([undefined]);
      expect(partesNoTom({ conteudo: '[Verso]\nG   D/F#', tom: 'G' }, 'A')).toEqual([{ parte: 'Verso', acordes: ['A', 'E/G#'] }]);
    });
  });

  it('se falta compasso em alguma parte, diz qual', () => {
    const r = musica('baixo', { mapa: [mapa[0]!, { parte: 'Ponte', vezes: 1 }] });
    expect(r.musicaInteira).toBeNull();
    expect(r.avisos.join(' ')).toContain('Ponte');
  });

  it('sem mapa, avisa; sem BPM ou em 7/8, o treino já avisou', () => {
    expect(musica('baixo', { mapa: [] }).avisos.join(' ')).toContain('mapa');
    expect(musica('baixo', { bpm: null as never })).toEqual({ musicaInteira: null, avisos: [] });
    expect(musica('baixo', { compasso: '7/8' })).toEqual({ musicaInteira: null, avisos: [] });
    expect(musica('voz', { tom: null as never })).toEqual({ musicaInteira: null, avisos: [] });
  });

  it('mapa que passa de 20 minutos é engano de cadastro', () => {
    const r = musica('violao', { mapa: [{ parte: 'Refrão', vezes: 16, compassos: 64 }] });
    expect(r.musicaInteira).toBeNull();
    expect(r.avisos.join(' ')).toContain('20 minutos');
  });
});

describe.skipIf(!temBanco)('treino da música do culto', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string, outro: string, igreja: string, culto: string, musica: string, fora: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const url = (m = musica, i = 'violao') => `/igrejas/${igreja}/cultos/${culto}/musicas/${m}/treino?instrumento=${i}`;

  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    lider = await logar(app, enviador, `tl-${rodada}@exemplo.com`);
    outro = await logar(app, enviador, `to-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Treino ${rodada}` })).json().id;
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 86_400_000).toISOString() })).json().id;
    musica = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Canção T', origemDeclarada: 'teste',
      versao: { nome: 'Ao vivo', tom: 'E', bpm: 72, compasso: '6/8', mapa: [{ parte: 'Refrão', vezes: 1, compassos: 4 }] } })).json().id;
    fora = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Fora do culto', origemDeclarada: 'teste' })).json().id;
    const v = (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas`)).json().itens.find((m: { id: string }) => m.id === musica).versoes[0].id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId: musica, versaoId: v, tom: 'D' }] });
  });
  afterAll(async () => { await fechar?.(); });

  it('vale o tom do culto, não o da gravação, com BPM e compasso da versão', async () => {
    const r = await pedir(lider, 'GET', url());
    expect(r.statusCode).toBe(200);
    const t = Treino.parse(r.json());
    expect(t).toMatchObject({ musicaId: musica, titulo: 'Canção T', instrumento: 'violao', tom: 'D', bpm: 72, compasso: '6/8' });
    expect(achar(t, 'cifras')[0]!.acordes[0]!.nome).toBe('D');
    expect(t.musicaInteira).toMatchObject({ tipo: 'musica', tempos: 8 });
  });

  it('usa a cifra que a igreja salvou, no tom do culto, e não devolve a letra', async () => {
    const v = (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas`)).json().itens.find((m: { id: string }) => m.id === musica).versoes[0].id;
    const salvou = await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${musica}/versoes/${v}/letra`,
      { conteudo: '[Refrão]\nE      F#m7\npalavra-da-letra', tom: 'E', origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true });
    expect(salvou.statusCode).toBe(200);
    const r = await pedir(lider, 'GET', url());
    expect(achar(Treino.parse(r.json()), 'cifras')[0]!.acordes.map((a) => a.nome)).toEqual(['D', 'Em']);
    expect(r.body).not.toContain('palavra-da-letra');
    expect((r.json().musicaInteira as Tipo<'musica'>).partes[0]!.acordes).toEqual(['D', 'Em7']);
    await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${musica}/versoes/${v}/letra`,
      { conteudo: 'E      F#m7', origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true });
    expect((await pedir(lider, 'GET', url())).json().avisos.join(' ')).toContain('não diz em que tom');
    expect((await pedir(lider, 'GET', url(musica, 'bateria'))).json().avisos).toEqual([]);
  });

  it('monta com a batida pedida e avisa quando ela não serve para a música', async () => {
    const com = async (id: string) => Treino.parse((await pedir(lider, 'GET', `${url(musica, 'bateria')}&batida=${id}`)).json());
    const passagem = await com('bateria-seis-passagem');
    expect(passagem).toMatchObject({ batida: { id: 'bateria-seis-passagem', nome: 'Seis com bumbo no 6' }, avisos: [] });
    expect((passagem.musicaInteira as Tipo<'musica'>).golpes.filter((g) => g.peca === 'bumbo')).toHaveLength(8);
    const outra = await com('bateria-prato');
    expect(outra.batida).toBeNull();
    expect(outra.avisos.join(' ')).toContain('não serve');
    expect(Treino.parse((await pedir(lider, 'GET', url(musica, 'bateria'))).json())).toMatchObject({ batida: null, avisos: [] });
  });

  it('indica a aula do que a música pede, até a pessoa concluir', async () => {
    const aulas = async () => Treino.parse((await pedir(lider, 'GET', url())).json()).aulas.map((a) => a.aulaId);
    expect(await aulas()).toEqual(['violao-3-4']);
    await pedir(lider, 'POST', '/aulas/violao-3-4/resultado', { nota: 90 });
    expect(await aulas()).toEqual([]);
  });

  it('música fora do repertório dá 404, instrumento desconhecido 400 e outra igreja não entra', async () => {
    expect((await pedir(lider, 'GET', url(fora))).statusCode).toBe(404);
    expect((await pedir(lider, 'GET', url(musica, 'harpa'))).statusCode).toBe(400);
    expect((await pedir(outro, 'GET', url())).statusCode).toBeGreaterThanOrEqual(403);
  });
});
