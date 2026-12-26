import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { buscarAula, nivelSugerido, TRILHAS } from '../src/conteudo/trilhas.js';
import { Aula } from '@mgb/contratos';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('conteúdo das trilhas', () => {
  it('toda aula listada existe, valida no contrato e tem id único', async () => {
    const { buscarAula } = await import('../src/conteudo/trilhas.js');
    const ids = TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => a.id)));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(() => Aula.parse(buscarAula(id))).not.toThrow();
    for (const t of TRILHAS) for (const m of t.modulos) expect(m.aulas.length).toBeGreaterThan(0);
  });

  it('nivelamento sugere 1 para quem nunca tocou e 3 para quem já toca no culto', () => {
    expect(nivelSugerido({ experiencia: 'nunca', leCifra: true, tocaNoCulto: true })).toBe(1);
    expect(nivelSugerido({ experiencia: 'menos_de_1_ano', leCifra: false, tocaNoCulto: false })).toBe(1);
    expect(nivelSugerido({ experiencia: 'menos_de_1_ano', leCifra: true, tocaNoCulto: false })).toBe(2);
    expect(nivelSugerido({ experiencia: 'mais_de_3_anos', leCifra: true, tocaNoCulto: true })).toBe(3);
  });
});

describe('conteúdo de cordas e bateria', () => {
  const PCS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const raizDe = (nota: string) => (PCS[nota[0]!]! + (nota[1] === '#' ? 1 : nota[1] === 'b' ? -1 : 0) + 12) % 12;
  const doNome = (nome: string) => {
    const [, letra, acidente, tipo = ''] = /^([A-G])(#|b)?(m7|m|5|7M|7|sus4|add9)?$/.exec(nome)!;
    const raiz = raizDe(`${letra}${acidente ?? ''}`);
    const intervalos: Record<string, number[]> = { '': [0, 4, 7], 5: [0, 7], 7: [0, 4, 7, 10], m: [0, 3, 7], m7: [0, 3, 7, 10], '7M': [0, 4, 7, 11], sus4: [0, 5, 7], add9: [0, 2, 4, 7] };
    return intervalos[tipo]!.map((i) => (raiz + i + 12) % 12).sort((a, b) => a - b);
  };
  const exerciciosDe = (instrumento: string) => TRILHAS.filter((t) => t.instrumento === instrumento)
    .flatMap((t) => t.modulos.flatMap((m) => m.aulas.flatMap((a) => buscarAula(a.id)!.exercicios)));

  it.each(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria'])('%s tem um módulo por nível', (instrumento) => {
    const trilha = TRILHAS.find((t) => t.instrumento === instrumento);
    // O teclado tem um oitavo, de harmonia.
    expect(trilha?.modulos.map((m) => m.nivel)).toEqual(instrumento === 'teclado' ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6, 7]);
  });

  it('semicolcheia só aparece no módulo "Quatro por tempo", devagar o bastante para a nota separar uma da outra', () => {
    for (const t of TRILHAS) for (const m of t.modulos) for (const a of m.aulas) {
      const finos = buscarAula(a.id)!.exercicios.filter((e) => {
        if (e.tipo !== 'batida' && e.tipo !== 'levada' && e.tipo !== 'acompanhar') return false;
        const tempos = (e.tipo === 'acompanhar' ? e.acordes : e.golpes).map((g) => g.tempo);
        if (e.compasso === '6/8') return false;
        for (const x of tempos) expect([a.id, Number.isInteger(x * 4)]).toEqual([a.id, true]);
        return tempos.some((x) => !Number.isInteger(x * 2));
      });
      expect([a.id, finos.length > 0]).toEqual([a.id, m.titulo === 'Quatro por tempo']);
      // Acima disto, uma semicolcheia fica mais curta que a folga de cada golpe.
      for (const e of finos) expect('bpm' in e && e.bpm).toBeLessThanOrEqual(80);
    }
    for (const t of TRILHAS) expect([t.instrumento, t.modulos[5]?.titulo]).toEqual([t.instrumento, t.instrumento === 'voz' ? 'Tons menores e três vozes' : 'Quatro por tempo']);
  });

  it('o módulo "No culto" traz pelo menos quatro aulas e o compasso 3/4 onde ele se toca', () => {
    for (const i of ['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria']) {
      const aulas = TRILHAS.find((t) => t.instrumento === i)!.modulos[3]!.aulas.map((a) => buscarAula(a.id)!);
      expect([i, aulas.length >= 4]).toEqual([i, true]);
      if (i !== 'guitarra' && i !== 'voz') expect([i, aulas.some((a) => a.exercicios.some((e) => 'compasso' in e && e.compasso === '3/4'))]).toEqual([i, true]);
    }
  });

  it('o módulo "Com a banda" traz quatro aulas em cada instrumento, com as mudanças que a banda faz junta', () => {
    for (const t of TRILHAS) {
      const modulo = t.modulos[4];
      expect([t.instrumento, modulo?.titulo, modulo?.aulas.length]).toEqual([t.instrumento, 'Com a banda', 4]);
    }
    // Quem não toca em 3/4 no módulo anterior aprende aqui.
    expect(exerciciosDe('guitarra').some((e) => 'compasso' in e && e.compasso === '3/4')).toBe(true);
  });

  it('o módulo "Tons menores" só usa notas do tom menor e a sensível que puxa para casa', () => {
    // Dó maior e Lá menor têm as mesmas notas, como Sol maior e Mi menor. Sol# e Ré# são as que puxam.
    const DE_LA = [9, 11, 0, 2, 4, 5, 7], DE_MI = [4, 6, 7, 9, 11, 0, 2];
    for (const t of TRILHAS.filter((x) => !['voz', 'bateria'].includes(x.instrumento))) {
      const modulo = t.modulos[6]!;
      expect([t.instrumento, modulo.titulo, modulo.aulas.length >= 3]).toEqual([t.instrumento, 'Tons menores', true]);
      const cabe = (n: number[], escala: number[], puxa: number) => n.every((x) => escala.includes(x % 12) || x % 12 === puxa);
      const sensivel = new Set<number>();
      for (const a of modulo.aulas) for (const e of buscarAula(a.id)!.exercicios) {
        const notas = e.tipo === 'cordas' ? e.notas.map((n) => e.afinacao[e.afinacao.length - n.corda]! + n.casa)
          : e.tipo === 'cifras' ? e.acordes.flatMap((x) => x.casas.flatMap((c, i) => (c === null ? [] : [e.afinacao[i]! + c])))
            : e.tipo === 'progressao' || e.tipo === 'acompanhar' ? e.acordes.flatMap((x) => x.notas) : [];
        expect([a.id, e.id, cabe(notas, DE_LA, 8) || cabe(notas, DE_MI, 3)]).toEqual([a.id, e.id, true]);
        for (const n of notas) if (n % 12 === 8 || n % 12 === 3) sensivel.add(n % 12);
      }
      expect([t.instrumento, sensivel.size > 0]).toEqual([t.instrumento, true]);
    }
  });

  it('nenhuma aula fala em bemol: a tela escreve as notas delas sempre com sustenido', () => {
    const achados = TRILHAS.flatMap((t) => t.modulos).flatMap((m) => m.aulas).map((r) => buscarAula(r.id)!).filter((a) => {
      const acordes = a.exercicios.flatMap((e) => (e.tipo === 'acorde' ? [e.nome] : 'acordes' in e ? e.acordes.map((x) => x.nome) : []));
      return /♭|\bbemol/.test([...a.teoria, a.dica, ...a.exercicios.map((e) => e.instrucao)].join(' ')) || acordes.some((n) => /[A-G]b/.test(n));
    }).map((a) => a.id);
    expect(achados).toEqual([]);
  });

  it('a mão alcança: cada forma e cada trecho de notas cabem em poucas casas', () => {
    for (const e of ['violao', 'guitarra', 'baixo'].flatMap(exerciciosDe)) {
      const grupos = e.tipo === 'cifras' ? e.acordes.map((a) => a.casas) : e.tipo === 'cordas' ? [e.notas.map((n) => n.casa)] : [];
      for (const g of grupos) {
        const presas = g.filter((c): c is number => !!c);
        if (presas.length) expect([e.instrucao, Math.max(...presas) - Math.min(...presas) <= 4]).toEqual([e.instrucao, true]);
      }
    }
  });

  it('tudo o que é 3/4 tem três tempos por compasso', () => {
    const em34 = ['teclado', 'violao', 'guitarra', 'baixo', 'bateria'].flatMap(exerciciosDe).filter((e) => 'compasso' in e && e.compasso === '3/4');
    for (const e of em34) expect(('tempos' in e ? e.tempos : 0) % 3).toBe(0);
  });

  it('a primeira aula de cada instrumento de corda ensina a afinar', () => {
    for (const i of ['violao', 'guitarra', 'baixo']) expect(exerciciosDe(i)[0]?.tipo).toBe('afinar');
  });

  it('toda forma de acorde soa exatamente as notas do nome da cifra', () => {
    const formas = ['violao', 'guitarra', 'baixo'].flatMap(exerciciosDe)
      .flatMap((e) => (e.tipo === 'cifras' ? e.acordes.map((a) => ({ ...a, afinacao: e.afinacao })) : []));
    expect(formas.length).toBeGreaterThan(0);
    for (const f of formas) {
      expect(f.casas).toHaveLength(f.afinacao.length);
      const soam = new Set(f.casas.flatMap((c, i) => (c === null ? [] : [(f.afinacao[i]! + c) % 12])));
      const [nome, baixo] = f.nome.split('/');
      expect([f.nome, [...soam].sort((a, b) => a - b)]).toEqual([f.nome, doNome(nome!)]);
      const grave = f.casas.findIndex((c) => c !== null);
      if (baixo) expect([f.nome, (f.afinacao[grave]! + f.casas[grave]!) % 12]).toEqual([f.nome, raizDe(baixo)]);
    }
  });

  it('no canto, tudo cabe numa oitava e a segunda voz anda em terças ou segura a nota', () => {
    const cantos = exerciciosDe('voz').flatMap((e) => (e.tipo === 'cantar' ? [e] : []));
    for (const e of cantos) for (const n of e.notas) expect(n >= 48 && n <= 60).toBe(true);
    const duetos = cantos.filter((e) => e.melodia);
    expect(duetos.length).toBeGreaterThan(0);
    for (const e of duetos) {
      expect(e.melodia).toHaveLength(e.notas.length);
      const pedal = new Set(e.notas).size === 1;
      if (!pedal) e.notas.forEach((n, i) => expect([3, 4]).toContain(Math.abs(n - e.melodia![i]!)));
    }
    // No módulo dos tons menores, tudo em Ré menor é da escala de Ré menor.
    const menor = TRILHAS.find((t) => t.instrumento === 'voz')!.modulos[5]!.aulas.map((a) => buscarAula(a.id)!).filter((a) => /menor/i.test(a.titulo));
    expect(menor.length).toBeGreaterThan(1);
    for (const a of menor) for (const e of a.exercicios) if (e.tipo === 'cantar') {
      for (const n of [...e.notas, ...(e.melodia ?? [])]) expect([e.instrucao, [2, 4, 5, 7, 9, 10, 0].includes(n % 12)]).toEqual([e.instrucao, true]);
    }
    // Sem ouvir a própria nota só faz sentido quando a melodia dá a referência.
    for (const e of cantos) if (e.referencia === 'nenhuma') expect(e.melodia).toBeDefined();
  });

  it('o módulo 7 do canto é para quem conduz: um tom para o povo e uma frase sem apoio', () => {
    const modulo = TRILHAS.find((t) => t.instrumento === 'voz')!.modulos[6];
    expect([modulo?.titulo, modulo?.aulas.length]).toEqual(['Conduzir o canto', 4]);
    const notasDe = (id: string) => buscarAula(id)!.exercicios.flatMap((e) => (e.tipo === 'cantar' ? [e.notas] : []));
    // A mesma frase em dois tons: todas as notas andam a mesma distância.
    const [grave, aguda] = notasDe('voz-7-3');
    expect(new Set(grave!.map((n, i) => aguda![i]! - n)).size).toBe(1);
    // Sem apoio, a frase termina onde começou, para a pessoa notar se caiu.
    for (const n of notasDe('voz-7-4')) expect(n.at(-1)).toBe(n[0]);
  });

  it('no canto, os nomes escritos depois dos dois-pontos são as notas do exercício', () => {
    const NOMES: Record<string, number> = { 'Dó': 0, 'Dó#': 1, 'Ré': 2, 'Ré#': 3, Mi: 4, 'Fá': 5, 'Fá#': 6, Sol: 7, 'Sol#': 8, 'Lá': 9, 'Lá#': 10, Si: 11 };
    let conferidos = 0;
    for (const e of exerciciosDe('voz')) {
      const lista = e.tipo === 'cantar' && !e.melodia && /: ([^:]+)\.$/.exec(e.instrucao)?.[1]?.split(/, | e /);
      if (e.tipo !== 'cantar' || !lista || !lista.every((x) => x in NOMES)) continue;
      expect([e.instrucao, e.notas.map((n) => n % 12)]).toEqual([e.instrucao, lista.map((x) => NOMES[x])]);
      conferidos++;
    }
    expect(conferidos).toBeGreaterThan(20);
  });

  it('a corda vizinha é dita pela grossura: no desenho a fina fica em cima, e no instrumento, embaixo', () => {
    const ambiguo = /\bcorda (abaixo|acima|de baixo|de cima|para baixo|para cima)|\bcordas (abaixo|acima)/;
    const achados = TRILHAS.filter((t) => ['violao', 'guitarra', 'baixo'].includes(t.instrumento)).flatMap((t) => t.modulos).flatMap((m) => m.aulas)
      .map((r) => buscarAula(r.id)!)
      .flatMap((a) => [...a.teoria, a.dica, ...a.exercicios.map((e) => e.instrucao)].filter((x) => ambiguo.test(x)).map((x) => `${a.id}: ${x}`));
    expect(achados).toEqual([]);
  });

  it('as cordas citadas existem no instrumento', () => {
    for (const e of ['violao', 'guitarra', 'baixo'].flatMap(exerciciosDe)) {
      if (e.tipo === 'cordas') for (const n of e.notas) expect(n.corda).toBeLessThanOrEqual(e.afinacao.length);
    }
  });

  it('golpes de batida e levada ficam dentro da duração e em ordem', () => {
    for (const e of ['teclado', 'violao', 'guitarra', 'baixo', 'bateria'].flatMap(exerciciosDe)) {
      if (e.tipo !== 'batida' && e.tipo !== 'levada' && e.tipo !== 'acompanhar') continue;
      const tempos = (e.tipo === 'acompanhar' ? e.acordes : e.golpes).map((g) => g.tempo);
      expect(tempos).toEqual([...tempos].sort((a, b) => a - b));
      expect(Math.max(...tempos)).toBeLessThan(e.tempos);
    }
  });

  it('6/8 aparece em cordas, bateria e teclado, com compassos inteiros', () => {
    for (const i of ['violao', 'baixo', 'bateria', 'teclado']) {
      const em68 = exerciciosDe(i).flatMap((e) => ('compasso' in e && e.compasso === '6/8' ? [e] : []));
      expect([i, em68.length > 0]).toEqual([i, true]);
      // Dois tempos por compasso, divididos em três.
      for (const e of em68) expect(e.tempos % 2).toBe(0);
    }
  });

  it('o módulo 7 da bateria é inteiro em 6/8, no andamento das levadas de 6/8 da biblioteca', () => {
    const modulo = TRILHAS.find((t) => t.instrumento === 'bateria')!.modulos[6]!;
    expect([modulo.titulo, modulo.aulas.length]).toEqual(['O 6/8 por dentro', 4]);
    for (const e of modulo.aulas.flatMap((a) => buscarAula(a.id)!.exercicios)) {
      expect(e).toMatchObject({ tipo: 'levada', compasso: '6/8' });
      if (e.tipo !== 'levada') continue;
      expect(e.bpm >= 40 && e.bpm <= 75).toBe(true);
      // Todo golpe cai numa das seis colcheias do compasso.
      for (const g of e.golpes) expect(Math.abs(g.tempo * 3 - Math.round(g.tempo * 3))).toBeLessThan(1e-9);
    }
  });

  it('no teclado, todo acorde tem as notas do nome (a barra é o baixo)', () => {
    const acordes = exerciciosDe('teclado').flatMap((e) => (e.tipo === 'acorde' ? [e] : e.tipo === 'progressao' || e.tipo === 'acompanhar' ? e.acordes : []));
    for (const a of acordes) {
      const [nome, baixo] = a.nome.split('/');
      expect([a.nome, [...new Set(a.notas.map((n) => n % 12))].sort((x, y) => x - y)]).toEqual([a.nome, doNome(nome!)]);
      if (baixo) expect([a.nome, Math.min(...a.notas) % 12]).toEqual([a.nome, raizDe(baixo)]);
    }
  });

  it('no teclado, tudo cabe em 61 teclas e a mão direita alcança o acorde', () => {
    const acordes = exerciciosDe('teclado').flatMap((e) => (e.tipo === 'acorde' ? [e] : e.tipo === 'progressao' || e.tipo === 'acompanhar' ? e.acordes : []));
    for (const a of acordes) {
      expect([a.nome, Math.min(...a.notas) >= 36 && Math.max(...a.notas) <= 96]).toEqual([a.nome, true]);
      const direita = a.notas.length > 3 && a.notas[1]! - a.notas[0]! > 5 ? a.notas.slice(1) : a.notas;
      expect([a.nome, Math.max(...direita) - Math.min(...direita) <= 12]).toEqual([a.nome, true]);
    }
  });

  it('na bateria, quem toca com metrônomo entra um nível acima', () => {
    expect(nivelSugerido({ experiencia: 'menos_de_1_ano', tocaComMetronomo: true, tocaNoCulto: false })).toBe(2);
    expect(nivelSugerido({ experiencia: 'mais_de_3_anos', tocaComMetronomo: true, tocaNoCulto: true })).toBe(3);
  });
});

describe.skipIf(!temBanco)('ensino pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });
  let ana: string;
  let bruno: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    ana = await logar(app, enviador, `ana-ensino-${rodada}@exemplo.com`);
    bruno = await logar(app, enviador, `bruno-ensino-${rodada}@exemplo.com`);
  });
  afterAll(async () => fechar?.());

  it('trilhas e aulas abrem sem login', async () => {
    const trilhas = await app.inject({ url: '/v1/trilhas' });
    expect(trilhas.statusCode).toBe(200);
    expect(trilhas.json().itens.map((t: { id: string }) => t.id)).toEqual(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria']);
    const aula = await app.inject({ url: '/v1/aulas/teclado-1-1' });
    expect(aula.json().exercicios[0].notas).toEqual([60]);
    expect(aula.json().treino).toMatchObject({ tipo: 'leitura' });
    expect((await app.inject({ url: '/v1/aulas/violao-1-1' })).json().treino).toBeNull();
    expect((await app.inject({ url: '/v1/aulas/teclado-9-9' })).statusCode).toBe(404);
  });

  it('o texto das aulas sai no idioma pedido', async () => {
    const ingles = { 'accept-language': 'en-US' };
    const aula = (await app.inject({ url: '/v1/aulas/violao-1-1', headers: ingles })).json();
    expect(aula.titulo).not.toBe(buscarAula('violao-1-1')!.titulo);
    const trilhas = (await app.inject({ url: '/v1/trilhas', headers: ingles })).json();
    expect(trilhas.itens[0].modulos[0].aulas[0].titulo).not.toBe(TRILHAS[0]!.modulos[0]!.aulas[0]!.titulo);
    expect((await app.inject({ url: '/v1/trilhas' })).json().itens[0].modulos[0].aulas[0].titulo).toBe(TRILHAS[0]!.modulos[0]!.aulas[0]!.titulo);
  });

  it('progresso pede login', async () => {
    expect((await app.inject({ url: '/v1/progresso' })).statusCode).toBe(401);
  });

  it('guarda a melhor nota e conclui com 70 ou mais, sem desconcluir', async () => {
    const enviar = (nota: number) => app.inject({ method: 'POST', url: '/v1/aulas/teclado-1-1/resultado', headers: auth(ana), payload: { nota } });
    expect((await enviar(50)).json()).toMatchObject({ melhorNota: 50, concluida: false, tentativas: 1 });
    expect((await enviar(85)).json()).toMatchObject({ melhorNota: 85, concluida: true, tentativas: 2 });
    expect((await enviar(40)).json()).toMatchObject({ melhorNota: 85, concluida: true, tentativas: 3 });
    expect((await app.inject({ method: 'POST', url: '/v1/aulas/nada-1-1/resultado', headers: auth(ana), payload: { nota: 90 } })).statusCode).toBe(404);
  });

  it('cada pessoa só vê o próprio progresso', async () => {
    const deAna = (await app.inject({ url: '/v1/progresso', headers: auth(ana) })).json();
    expect(deAna.aulas.map((a: { aulaId: string }) => a.aulaId)).toEqual(['teclado-1-1']);
    const deBruno = (await app.inject({ url: '/v1/progresso', headers: auth(bruno) })).json();
    expect(deBruno.aulas).toEqual([]);
  });

  it('nivelamento grava o nível no perfil e aponta o módulo de entrada', async () => {
    const r = await app.inject({ method: 'POST', url: '/v1/nivelamentos', headers: auth(bruno),
      payload: { instrumento: 'teclado', experiencia: '1_a_3_anos', leCifra: true, tocaNoCulto: false } });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toEqual({ instrumento: 'teclado', nivel: 2, moduloInicial: 'teclado-2' });
    const voz = await app.inject({ method: 'POST', url: '/v1/nivelamentos', headers: auth(bruno),
      payload: { instrumento: 'voz', experiencia: 'mais_de_3_anos', leCifra: true, tocaNoCulto: true } });
    expect(voz.json()).toEqual({ instrumento: 'voz', nivel: 3, moduloInicial: 'voz-3' });
    const p = (await app.inject({ url: '/v1/progresso', headers: auth(bruno) })).json();
    expect(p.niveis).toEqual(expect.arrayContaining([{ instrumento: 'teclado', nivel: 2 }, { instrumento: 'voz', nivel: 3 }]));
  });

  it('nivelamento e progresso valem para os instrumentos novos', async () => {
    const carla = await logar(app, enviador, `carla-ensino-${rodada}@exemplo.com`);
    const nivelar = (payload: object) => app.inject({ method: 'POST', url: '/v1/nivelamentos', headers: auth(carla), payload });
    const bateria = await nivelar({ instrumento: 'bateria', experiencia: 'mais_de_3_anos', tocaComMetronomo: true, tocaNoCulto: true });
    expect(bateria.json()).toEqual({ instrumento: 'bateria', nivel: 3, moduloInicial: 'bateria-3' });
    await nivelar({ instrumento: 'baixo', experiencia: 'nunca', leCifra: false, tocaNoCulto: false });
    const p = (await app.inject({ url: '/v1/progresso', headers: auth(carla) })).json();
    expect(p.niveis).toEqual(expect.arrayContaining([{ instrumento: 'bateria', nivel: 3 }, { instrumento: 'baixo', nivel: 1 }]));
  });
});

describe('o que se bate em cada batida das aulas', () => {
  const batidas = Object.values(TRILHAS).flatMap((t) => t.modulos.flatMap((m) => m.aulas)).flatMap((a) => buscarAula(a.id)!.exercicios
    .flatMap((ex) => (ex.tipo === 'batida' && ex.acordes ? [{ onde: `${a.id} ${ex.id}`, ex, acordes: ex.acordes }] : [])));
  it('começa com a batida, vai em ordem e cada troca cai num golpe', () => {
    expect(batidas.length).toBeGreaterThan(0);
    for (const { onde, ex, acordes } of batidas) {
      expect(acordes[0]!.tempo, onde).toBe(0);
      expect(acordes.every((a, i) => !i || a.tempo > acordes[i - 1]!.tempo), onde).toBe(true);
      for (const a of acordes) expect(ex.golpes.some((g) => Math.abs(g.tempo - a.tempo) < 0.01), `${onde} ${a.nome}`).toBe(true);
    }
  });
  it('quem lê "em E5", "o Am" ou "na corda Mi" vê e ouve isso', () => {
    const nomes = (onde: string) => batidas.find((b) => b.onde === onde)?.acordes.map((a) => a.nome);
    expect(nomes('guitarra-3-1 a')).toEqual(['E5']);
    expect(nomes('violao-7-1 b')).toEqual(['Am']);
    expect(nomes('violao-3-3 b')).toEqual(['Em', 'C', 'G', 'D']);
    expect(nomes('baixo-1-2 b')).toEqual(['Mi']);
  });
  it('na guitarra toda batida mostra o que tocar, menos a de cordas abafadas', () => {
    const sem = Object.values(TRILHAS).flatMap((t) => t.modulos.flatMap((m) => m.aulas)).filter((a) => a.id.startsWith('guitarra-')).flatMap((a) => buscarAula(a.id)!.exercicios.filter((ex) => ex.tipo === 'batida' && !ex.acordes).map((ex) => `${a.id} ${ex.id}`));
    expect(sem).toEqual(['guitarra-6-1 a', 'guitarra-6-1 b']);
  });
});
