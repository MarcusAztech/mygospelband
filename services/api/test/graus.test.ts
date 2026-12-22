import { randomUUID } from 'node:crypto';
import { TeoriaEmGraus } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { grausDoTom, musicaEmGraus } from '../src/conteudo/graus.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const acordes = (tom: string) => grausDoTom(tom)!.graus.map((g) => g.acorde).join(' ');
const cifra = (conteudo: string, tom: string) => ({ conteudo, tom });

describe('graus do tom', () => {
  it.each([
    ['G', 'G Am Bm C D Em F#°'],
    ['F', 'F Gm Am Bb C Dm E°'],
    ['F#', 'F# G#m A#m B C# D#m E#°'],
    ['Em', 'Em F#° G Am Bm C D'],
    ['Cm', 'Cm D° Eb Fm Gm Ab Bb'],
    // Com sustenido, estes teriam nota com dois sustenidos: escreve-se com bemol.
    ['A#', 'Bb Cm Dm Eb F Gm A°'],
    ['D#', 'Eb Fm Gm Ab Bb Cm D°'],
  ])('%s', (tom, esperado) => expect(acordes(tom)).toBe(esperado));

  it('todo tom usa as sete letras, uma vez cada', () => {
    for (const nota of ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B']) {
      for (const m of ['', 'm']) {
        const { graus } = grausDoTom(nota + m)!;
        expect(new Set(graus.map((g) => g.acorde[0])).size).toBe(7);
        expect(graus.every((g) => !/##|bb/.test(g.acorde))).toBe(true);
      }
    }
  });

  it('diz o algarismo, o papel e as notas de cada grau', () => {
    const { graus } = grausDoTom('C')!;
    expect(graus.map((g) => g.romano)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(graus.map((g) => g.papel)).toEqual(['repouso', 'preparacao', 'repouso', 'preparacao', 'tensao', 'repouso', 'tensao']);
    expect(graus[0]!.notas).toEqual([60, 64, 67]);
    expect(graus[6]!.notas).toEqual([71, 74, 77]);
    expect(grausDoTom('Am')!.graus.map((g) => g.romano)).toEqual(['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
  });

  it('não entende tom estranho', () => expect(grausDoTom('H')).toBeNull());
});

describe('música em graus', () => {
  it('escreve cada parte, sem repetir o acorde que continua', () => {
    const m = musicaEmGraus('Rio', 'G', cifra('[Verso]\nG  G  D/F#  Em7  C9\n[Refrão]\nC  D7  G', 'G'), 'G')!;
    expect(m.partes.map((p) => [p.parte, p.acordes.map((a) => `${a.romano}:${a.acorde}`).join(' ')])).toEqual([
      ['Verso', 'I:G V:D/F# vi:Em7 IV:C9'], ['Refrão', 'IV:C V:D7 I:G'],
    ]);
    expect(m.partes.flatMap((p) => p.acordes).every((a) => a.doTom)).toBe(true);
  });

  it('em outro tom muda o acorde e não muda o grau', () => {
    const letra = cifra('G  D  Em  C', 'G');
    const emA = musicaEmGraus('Rio', 'G', letra, 'A')!;
    expect(emA.tom).toBe('A');
    expect(emA.partes[0]!.acordes.map((a) => a.acorde)).toEqual(['A', 'E', 'F#m', 'D']);
    expect(emA.partes[0]!.acordes.map((a) => a.romano)).toEqual(['I', 'V', 'vi', 'IV']);
  });

  it('música menor fica no tom dela quando o tom pedido é maior', () => {
    const m = musicaEmGraus('Noite', 'Em', cifra('Em  C  G  D', 'Em'), 'A')!;
    expect(m.tom).toBe('Em');
    expect(m.partes[0]!.acordes.map((a) => a.romano)).toEqual(['i', 'VI', 'III', 'VII']);
  });

  it('marca o que é de fora do tom', () => {
    const [p] = musicaEmGraus('Fora', 'G', cifra('G  F  A7  Cm  Dsus4  F#m7(b5)  Baug', 'G'), 'G')!.partes;
    expect(p!.acordes.map((a) => [a.romano, a.doTom])).toEqual([
      ['I', true], ['bVII', false], ['II', false], ['iv', false], ['Vsus', true], ['vii°', true], ['III+', false],
    ]);
    // Dsus4 toca ré, sol e lá: nem maior nem menor.
    expect(p!.acordes[4]!.notas.map((n) => n % 12).sort((a, b) => a - b)).toEqual([2, 7, 9]);
  });

  it('sem cifra ou sem tom, não há o que mostrar', () => {
    expect(musicaEmGraus('Vazia', 'G', cifra('só letra aqui', 'G'), 'G')).toBeNull();
    expect(musicaEmGraus('Sem tom', 'H', cifra('G D', 'G'), 'G')).toBeNull();
  });
});

describe.skipIf(!temBanco)('graus pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('traz as músicas dos cultos da igreja sem a letra, e quem é de fora não as vê', async () => {
    expect((await app.inject({ url: '/v1/graus' })).statusCode).toBe(401);
    const lider = await logar(app, enviador, `graus-lider-${rodada}@exemplo.com`);
    const vazia = TeoriaEmGraus.parse((await pedir(lider, 'GET', '/graus')).json());
    expect([vazia.tom, vazia.musicas]).toEqual(['G', []]);

    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Graus ${rodada}` })).json().id;
    const criar = async (titulo: string, conteudo?: string) => {
      const musicaId = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json().id;
      const url = `/igrejas/${igreja}/musicas/${musicaId}/versoes`;
      const versaoId = (await pedir(lider, 'POST', url, { nome: 'Do culto', tom: 'D' })).json().versoes[0].id;
      if (conteudo) expect((await pedir(lider, 'PUT', `${url}/${versaoId}/letra`, { conteudo, tom: 'D', origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true })).statusCode).toBe(200);
      return { musicaId, versaoId };
    };
    const itens = [await criar('Com cifra', '[Refrão]\nD       G\nsegredo-da-letra'), await criar('Sem cifra')];
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString() })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens })).statusCode).toBe(200);

    // Sem escolher, o tom é o da primeira música.
    const cheia = await pedir(lider, 'GET', '/graus');
    expect(cheia.body).not.toContain('segredo');
    const teoria = TeoriaEmGraus.parse(cheia.json());
    expect(teoria.tom).toBe('D');
    expect(teoria.musicas.map((m) => [m.titulo, m.tom, m.partes[0]!.parte])).toEqual([['Com cifra', 'D', 'Refrão']]);

    const emBb = TeoriaEmGraus.parse((await pedir(lider, 'GET', '/graus?tom=Bb')).json());
    expect(emBb.musicas[0]!.partes[0]!.acordes.map((a) => a.acorde)).toEqual(['Bb', 'Eb']);
    expect((await pedir(lider, 'GET', '/graus?tom=H')).statusCode).toBe(400);
    expect((await pedir(lider, 'GET', `/graus?tom=${encodeURIComponent('F#m')}`)).json().tom).toBe('F#m');

    const outro = await logar(app, enviador, `graus-outro-${rodada}@exemplo.com`);
    expect((await pedir(outro, 'GET', '/graus')).json().musicas).toEqual([]);
  });
});
