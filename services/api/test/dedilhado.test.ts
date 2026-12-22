import { randomUUID } from 'node:crypto';
import { TreinoDeDedilhado } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { DESENHOS, montarDedilhado } from '../src/conteudo/dedilhado.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const nomes = (t: TreinoDeDedilhado) => t.sequencias.map((s) => [s.musica, s.acordes.map((a) => a.nome).join(' '), s.desenho]);

describe('treino de dedilhado', () => {
  it('usa o começo da música, na forma simples e sem repetir o acorde seguido', () => {
    const t = montarDedilhado([{ titulo: 'Aurora', compasso: '4/4', acordes: ['G', 'G7', 'D/F#', 'Em7', 'C9', 'G', 'D'] }]);
    expect(nomes(t)[0]).toEqual(['Aurora', 'G D Em C', 'quatro']);
    expect(t.sequencias).toHaveLength(3);
  });
  it('três e seis por compasso pedem o desenho de seis notas', () => {
    for (const compasso of ['3/4', '6/8', '12/8']) expect(nomes(montarDedilhado([{ titulo: 'X', compasso, acordes: ['A', 'D'] }]))[0]).toEqual(['X', 'A D', 'sobe-desce']);
  });
  it('não emenda acordes que na música têm outro no meio', () => {
    expect(nomes(montarDedilhado([{ titulo: 'X', compasso: null, acordes: ['A', 'Bº', 'D', 'E', 'A'] }]))[0]).toEqual(['X', 'D E A', 'quatro']);
  });
  it('música de um acorde só fica de fora, e sem música vêm as comuns', () => {
    const t = montarDedilhado([{ titulo: 'X', compasso: null, acordes: ['A', 'A7'] }]);
    expect(t.sequencias.map((s) => s.musica)).toEqual([null, null, null]);
    expect(t.sequencias[0]!.acordes[0]).toEqual({ nome: 'G', casas: [3, 2, 0, 0, 0, 3] });
  });
  it('as três cordas finas soam em toda forma, porque é nelas que os dedos tocam', () => {
    const notas = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const todos = notas.flatMap((n) => [n, `${n}m`]);
    for (const acorde of todos) {
      const { casas } = montarDedilhado([{ titulo: 'X', compasso: null, acordes: [acorde, acorde === 'C' ? 'G' : 'C'] }]).sequencias[0]!.acordes[0]!;
      expect([acorde, casas.slice(3).includes(null), casas.slice(0, 3).some((c) => c !== null)]).toEqual([acorde, false, true]);
    }
  });
  it('todo desenho começa no polegar e nunca repete o dedo seguido', () => {
    for (const { id, dedos } of DESENHOS) {
      expect([id, dedos[0]]).toEqual([id, 'P']);
      expect([id, dedos.some((d, i) => d === dedos[(i + 1) % dedos.length])]).toEqual([id, false]);
    }
  });
});

describe.skipIf(!temBanco)('dedilhado pela API', () => {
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

  it('exige entrar, monta o treino e conta a prática no dia', async () => {
    expect((await app.inject({ url: '/v1/dedilhado' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `dedilhado-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    const t = TreinoDeDedilhado.parse((await app.inject({ url: '/v1/dedilhado', headers })).json());
    expect(t.desenhos.map((d) => d.id)).toEqual(DESENHOS.map((d) => d.id));
    expect(t.sequencias).toHaveLength(3);
    const feito = await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'dedilhado', nota: 80 } });
    expect([feito.statusCode, feito.json()]).toEqual([201, { nota: 80, minutos: 2 }]);
  });
});
