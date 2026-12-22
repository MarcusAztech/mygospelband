import { randomUUID } from 'node:crypto';
import { CantarEmVozes, FAIXA_DO_NAIPE, Naipe, type AcordeEmVozes, type ParteEmVozes } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { musicaEmGraus } from '../src/conteudo/graus.js';
import { caminhoComum, emVozes } from '../src/conteudo/vozes.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const NAIPES = Naipe.options;
const TONS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const cantar = (acordes: string, tom = 'G') => emVozes(musicaEmGraus('Teste', tom, { conteudo: acordes, tom }, tom)!.partes);
const classes = (a: AcordeEmVozes) => [...new Set(NAIPES.map((n) => a[n] % 12))].sort((x, y) => x - y);

function conferir({ acordes }: ParteEmVozes) {
  for (const a of acordes) {
    for (const n of NAIPES) {
      expect(a[n]).toBeGreaterThanOrEqual(FAIXA_DO_NAIPE[n].grave);
      expect(a[n]).toBeLessThanOrEqual(FAIXA_DO_NAIPE[n].aguda);
    }
    expect(a.soprano).toBeGreaterThan(a.contralto);
    expect(a.contralto).toBeGreaterThan(a.tenor);
    expect(a.tenor).toBeGreaterThanOrEqual(a.baixo);
    expect(a.soprano - a.contralto).toBeLessThanOrEqual(12);
    expect(a.contralto - a.tenor).toBeLessThanOrEqual(12);
  }
}

/** Duas vozes que andam juntas em quinta ou oitava somem uma na outra. */
function paralelas(acordes: AcordeEmVozes[]) {
  let n = 0;
  acordes.slice(1).forEach((b, i) => {
    const a = acordes[i]!;
    NAIPES.forEach((x, j) => NAIPES.slice(j + 1).forEach((y) => {
      const antes = (a[x] - a[y]) % 12, depois = (b[x] - b[y]) % 12;
      if (antes === depois && (antes === 0 || antes === 7) && Math.sign(b[x] - a[x]) === Math.sign(b[y] - a[y]) && b[x] !== a[x]) n++;
    }));
  });
  return n;
}

describe('quatro vozes', () => {
  it('em todo tom, cada voz fica na sua faixa e o acorde sai completo', () => {
    for (const tom of TONS.flatMap((t) => [t, `${t}m`])) {
      const parte = emVozes(caminhoComum(tom).partes)[0]!;
      conferir(parte);
      expect(parte.acordes).toHaveLength(4);
      for (const a of parte.acordes) expect(classes(a)).toHaveLength(3);
    }
  });

  it('as vozes de cima andam pouco e não correm em paralelo', () => {
    for (const tom of TONS) {
      const { acordes } = emVozes(caminhoComum(tom).partes)[0]!;
      expect(paralelas(acordes)).toBe(0);
      acordes.slice(1).forEach((b, i) => {
        for (const n of ['soprano', 'contralto', 'tenor'] as const) expect(Math.abs(b[n] - acordes[i]![n])).toBeLessThanOrEqual(5);
      });
    }
  });

  it('o baixo canta a fundamental, ou a nota depois da barra', () => {
    const [p] = cantar('G  D/F#  Em7  C/D');
    conferir(p!);
    expect(p!.acordes.map((a) => a.baixo % 12)).toEqual([7, 6, 4, 2]);
    expect(classes(p!.acordes[3]!)).toEqual([0, 2, 4, 7]);
  });

  it('suspenso, diminuto e quinta sozinha também saem', () => {
    const [p] = cantar('G  Dsus4  F#dim  G5');
    conferir(p!);
    expect(p!.acordes.map(classes)).toEqual([[2, 7, 11], [2, 7, 9], [0, 6, 9], [2, 7]]);
  });

  it('parte comprida vem só com o começo e avisa', () => {
    const [longa, curta] = cantar('[Verso]\nG D Em C G D Em C G\n[Refrão]\nC G');
    expect([longa!.acordes.length, longa!.cortada]).toEqual([8, true]);
    expect([curta!.acordes.length, curta!.cortada, curta!.parte]).toEqual([2, false, 'Refrão']);
  });
});

describe.skipIf(!temBanco)('vozes pela API', () => {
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

  it('escolhe entre as músicas dos cultos, sem a letra, e quem é de fora não as alcança', async () => {
    expect((await app.inject({ url: '/v1/vozes' })).statusCode).toBe(401);
    const lider = await logar(app, enviador, `vozes-lider-${rodada}@exemplo.com`);
    const vazia = CantarEmVozes.parse((await pedir(lider, 'GET', '/vozes')).json());
    expect([vazia.musicas, vazia.musicaId, vazia.partes[0]!.acordes.map((a) => a.acorde)]).toEqual([[], null, ['G', 'D', 'Em', 'C']]);

    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Vozes ${rodada}` })).json().id;
    const criar = async (titulo: string, tom: string, conteudo: string) => {
      const musicaId = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json().id;
      const url = `/igrejas/${igreja}/musicas/${musicaId}/versoes`;
      const versaoId = (await pedir(lider, 'POST', url, { nome: 'Do culto', tom })).json().versoes[0].id;
      await pedir(lider, 'PUT', `${url}/${versaoId}/letra`, { conteudo, tom, origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true });
      return { musicaId, versaoId };
    };
    const itens = [await criar('Uma', 'D', 'D  A\nsegredo-da-letra'), await criar('Outra', 'Em', 'Em  C')];
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString() })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens })).statusCode).toBe(200);

    const primeira = await pedir(lider, 'GET', '/vozes');
    expect(primeira.body).not.toContain('segredo');
    const r = CantarEmVozes.parse(primeira.json());
    expect(r.musicas.map((m) => m.titulo)).toEqual(['Uma', 'Outra']);
    expect([r.musicaId, r.tom]).toEqual([itens[0]!.musicaId, 'D']);

    const url = `/vozes?musicaId=${itens[1]!.musicaId}`;
    const outra = CantarEmVozes.parse((await pedir(lider, 'GET', url)).json());
    expect([outra.musicaId, outra.tom, outra.partes[0]!.acordes.map((a) => a.acorde)]).toEqual([itens[1]!.musicaId, 'Em', ['Em', 'C']]);

    const deFora = await logar(app, enviador, `vozes-fora-${rodada}@exemplo.com`);
    expect((await pedir(deFora, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(deFora, 'GET', '/vozes?musicaId=x')).statusCode).toBe(400);
  });
});
