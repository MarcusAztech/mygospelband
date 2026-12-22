import { randomUUID } from 'node:crypto';
import { RodadaInversoes } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarInversoes } from '../src/conteudo/inversoes.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const caminho = (acordes: string[]) => montarInversoes([{ titulo: 'X', acordes }]).sequencias[0]!.acordes;
const andou = (a: number[], b: number[]) => a.reduce((s, n, i) => s + Math.abs(n - b[i]!), 0);

describe('acordes perto da mão', () => {
  it('começa na posição de sempre e segue pela mais perto', () => {
    // De C para F o Dó fica. De F para G subir ou descer dá na mesma, e descer deixa a mão onde começou.
    expect(caminho(['C', 'F', 'G', 'C'])).toEqual([
      { nome: 'C', notas: [60, 64, 67] }, { nome: 'F', notas: [60, 65, 69] }, { nome: 'G', notas: [59, 62, 67] }, { nome: 'C', notas: [60, 64, 67] },
    ]);
  });
  it('nenhuma outra posição fechada do acorde anda menos', () => {
    const tons = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap((n) => [n, `${n}m`]);
    for (const de of tons) for (const para of tons.filter((t) => t !== de)) {
      const [a, b] = caminho([de, para]) as [{ notas: number[] }, { notas: number[] }];
      const outras = b.notas.map((_, i) => i).flatMap((i) => [-24, -12, 0, 12, 24].map((o) => [...b.notas.slice(i), ...b.notas.slice(0, i).map((n) => n + 12)].map((n) => n + o)));
      expect([de, para, Math.min(...outras.map((o) => andou(a.notas, o)))]).toEqual([de, para, andou(a.notas, b.notas)]);
    }
  });
  it('usa as músicas primeiro, sem juntar o que tem outro acorde no meio, e completa com as comuns', () => {
    const { sequencias } = montarInversoes([{ titulo: 'Aurora', acordes: ['A', 'Bº', 'D/F#', 'E', 'A', 'D', 'E'] }, { titulo: 'Um só', acordes: ['A', 'A7'] }]);
    expect(sequencias.map((s) => [s.musica, s.acordes.map((a) => a.nome).join(' ')])).toEqual([['Aurora', 'D E A D'], [null, 'C F G C'], [null, 'G D Em C']]);
  });
});

describe.skipIf(!temBanco)('inversões pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('exige entrar, monta a rodada e conta a prática no dia', async () => {
    expect((await app.inject({ url: '/v1/inversoes/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `inversoes-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    expect(RodadaInversoes.parse((await app.inject({ url: '/v1/inversoes/rodada', headers })).json()).sequencias).toHaveLength(3);
    const feito = await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'inversoes', nota: 90 } });
    expect([feito.statusCode, feito.json()]).toEqual([201, { nota: 90, minutos: 2 }]);
  });
});
