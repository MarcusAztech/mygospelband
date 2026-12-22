import { randomUUID } from 'node:crypto';
import { RodadaTom, transporAcorde } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { classeDe, grausDoTom } from '../src/conteudo/graus.js';
import { montarRodadaDeTom, type MusicaParaMudar } from '../src/conteudo/mudar-tom.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const SEMENTES = Array.from({ length: 150 }, (_, i) => i);
const NIVEIS = [1, 2, 3] as const;
const resto12 = (n: number) => ((n % 12) + 12) % 12;
const rodada = (s: number, n: 1 | 2 | 3, capo = true, musicas: MusicaParaMudar[] = []) => montarRodadaDeTom(s, n, { capo, musicas });
const perguntas = (n: 1 | 2 | 3, capo = true) => SEMENTES.flatMap((s) => rodada(s, n, capo).perguntas);

describe('rodada de mudar de tom', () => {
  it.each(NIVEIS)('nível %i: oito perguntas diferentes, quatro opções, uma certa', (nivel) => {
    for (const s of SEMENTES) for (const capo of [true, false]) {
      const r = RodadaTom.parse(rodada(s, nivel, capo));
      expect(r.perguntas).toHaveLength(8);
      expect(new Set(r.perguntas.map((p) => [p.tipo, p.de, p.para, p.acorde].join())).size).toBe(8);
      for (const p of r.perguntas) {
        expect(new Set(p.opcoes).size).toBe(4);
        expect(p.opcoes).toContain(p.certa);
        expect(resto12(classeDe(p.para) - classeDe(p.de))).toBe(resto12(p.semitons));
        expect(p.de.endsWith('m')).toBe(p.para.endsWith('m'));
      }
    }
  });
  it('a certa é o acorde do mesmo grau no tom de chegada, escrito do jeito desse tom', () => {
    for (const n of NIVEIS) for (const p of perguntas(n)) {
      if (p.tipo === 'casa') { expect(p.certa).toBe(`casa ${p.semitons}`); continue; }
      const raiz = (a: string) => /^[A-G][#b]?/.exec(a)![0];
      const grau = grausDoTom(p.de)!.graus.findIndex((g) => raiz(g.acorde) === raiz(p.acorde!));
      expect(raiz(p.certa)).toBe(raiz(grausDoTom(p.para)!.graus[grau]!.acorde));
      expect(p.certa.replace(raiz(p.certa), '').split('/')[0]).toBe(p.acorde!.replace(raiz(p.acorde!), '').split('/')[0]);
    }
  });
  it('capotraste só para quem usa, e a casa cabe no braço', () => {
    for (const n of NIVEIS) {
      expect(perguntas(n, false).every((p) => p.tipo === 'mudar')).toBe(true);
      for (const s of SEMENTES) expect(new Set(rodada(s, n).perguntas.map((p) => p.tipo)).size).toBe(3);
      expect(perguntas(n).filter((p) => p.tipo !== 'mudar').every((p) => p.semitons >= 1 && p.semitons <= 7)).toBe(true);
    }
  });
  it('cada nível traz o que é dele', () => {
    const [um, dois, tres] = NIVEIS.map((n) => perguntas(n, false));
    expect(um!.every((p) => Math.abs(p.semitons) === 2 && /^[A-G]#?m?$/.test(p.acorde!))).toBe(true);
    expect(Math.max(...dois!.map((p) => Math.abs(p.semitons)))).toBe(3);
    expect(dois!.every((p) => !p.de.endsWith('m') && !p.acorde!.includes('/'))).toBe(true);
    expect(tres!.some((p) => p.de.endsWith('m'))).toBe(true);
    expect(tres!.some((p) => p.acorde!.includes('/'))).toBe(true);
    expect(tres!.some((p) => p.acorde!.includes('7'))).toBe(true);
  });
  it('três perguntas usam a música do culto, com acorde que cabe no nível', () => {
    const musicas = [{ titulo: 'Grande Deus', tom: 'G', acordes: ['G', 'D/F#', 'Em7', 'C', 'D', 'G'] }, { titulo: 'Em bemol', tom: 'Gb', acordes: ['Gb'] }];
    for (const n of NIVEIS) for (const s of SEMENTES) {
      const dela = rodada(s, n, true, musicas).perguntas.filter((p) => p.musica);
      expect(dela).toHaveLength(3);
      for (const p of dela) {
        expect([p.tipo, p.musica, p.de]).toEqual(['mudar', 'Grande Deus', 'G']);
        expect(musicas[0]!.acordes).toContain(p.acorde);
        if (n < 3) expect(p.acorde).toMatch(/^[A-G][#b]?m?$/);
        expect(p.certa).toBe(transporAcorde(p.acorde!, p.semitons, p.para));
      }
    }
  });
  it('a mesma semente dá a mesma rodada', () => {
    expect(rodada(7, 2)).toEqual(rodada(7, 2));
    expect(rodada(7, 2)).not.toEqual(rodada(8, 2));
  });
});

describe.skipIf(!temBanco)('mudar de tom pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('sobe de nível com as notas, e quem só toca teclado não recebe pergunta de capotraste', async () => {
    expect((await app.inject({ url: '/v1/tom/rodada' })).statusCode).toBe(401);
    const ana = await logar(app, enviador, `tom-${randomUUID().slice(0, 8)}@exemplo.com`);
    const ver = async (q = '') => RodadaTom.parse((await pedir(ana, 'GET', `/tom/rodada${q}`)).json());
    const temCapo = (r: RodadaTom) => r.perguntas.some((p) => p.tipo !== 'mudar');
    expect([(await ver()).nivel, (await ver('?nivel=3')).nivel, temCapo(await ver())]).toEqual([1, 3, true]);
    expect((await pedir(ana, 'GET', '/tom/rodada?nivel=4')).statusCode).toBe(400);
    for (let i = 0; i < 2; i++) {
      const r = await pedir(ana, 'POST', '/praticas-livres', { tipo: 'tom', nivel: 1, nota: 100 });
      expect([r.statusCode, r.json()]).toEqual([201, { nota: 100, minutos: 2 }]);
    }
    expect((await ver()).nivel).toBe(2);
    const { id } = (await pedir(ana, 'POST', '/igrejas', { nome: 'Igreja do Tom' })).json();
    for (const [instrumentos, capo] of [[['teclado'], false], [['teclado', 'violao'], true]] as const) {
      expect((await pedir(ana, 'PUT', `/igrejas/${id}/eu/instrumentos`, { instrumentos })).statusCode).toBe(200);
      expect(temCapo(await ver())).toBe(capo);
    }
  });
});
