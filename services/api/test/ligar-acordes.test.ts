import { randomUUID } from 'node:crypto';
import { RodadaLigar } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { montarLigacoes } from '../src/conteudo/ligar-acordes.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const trocas = (tom: string, acordes: string[]) => montarLigacoes([{ titulo: 'X', tom, acordes }]).sequencias[0]!.trocas;
const nomes = (t: ReturnType<typeof trocas>[number]) => t.ligacoes.map((l) => l.nome);

describe('ligar os acordes no baixo', () => {
  it('valem as vizinhas da nota de chegada: as da escala e as de meio tom', () => {
    const [t] = trocas('G', ['G', 'C']);
    expect(t).toMatchObject({ de: { acorde: 'G', nome: 'Sol', corda: 4, casa: 3 }, para: { acorde: 'C', nome: 'Dó', corda: 3, casa: 3 } });
    expect(t!.ligacoes.map((l) => [l.nome, l.distancia])).toEqual([['Si', -1], ['Ré♭', 1], ['Ré', 2]]);
  });
  it('a nota de onde se sai não liga nada, mesmo sendo vizinha', () => {
    expect(nomes(trocas('C', ['C', 'Dm'])[0]!)).toEqual(['Dó#', 'Mi♭', 'Mi']);
  });
  it('um tom de distância só vale se está na escala', () => {
    // Em Sol o Fá é sustenido: o Fá natural, um tom abaixo de Sol, fica de fora.
    expect(nomes(trocas('G', ['C', 'G'])[0]!)).toEqual(['Fá#', 'Lá♭', 'Lá']);
  });
  it('acorde com barra vale a nota do baixo', () => {
    expect(trocas('G', ['D/F#', 'A']).map((t) => [t.de.acorde, t.de.nome, t.para.nome])).toEqual([['D/F#', 'Fá#', 'Lá']]);
  });
  it('acordes a meio tom um do outro já estão ligados: a troca fica de fora', () => {
    expect(trocas('G', ['G', 'D/F#', 'Em', 'C']).map((t) => [t.de.acorde, t.para.acorde])).toEqual([['D/F#', 'Em'], ['Em', 'C']]);
    expect(montarLigacoes([{ titulo: 'X', tom: 'G', acordes: ['G', 'D/F#'] }]).sequencias.every((s) => s.musica === null)).toBe(true);
  });
  it('toda troca tem saída, em qualquer tom', () => {
    const notas = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const vizinhas = (a: string, b: string) => [1, 11].includes((notas.indexOf(a) - notas.indexOf(b) + 12) % 12);
    for (const tom of [...notas, 'Am', 'Em', 'F#m']) for (const de of notas) for (const para of notas.filter((n) => n !== de)) {
      if (vizinhas(de, para)) continue;
      const t = trocas(tom, [de, para])[0]!;
      expect([tom, de, para, t.de.acorde === de && t.ligacoes.length > 0 && t.ligacoes.every((l) => l.nota % 12 !== t.de.nota % 12)]).toEqual([tom, de, para, true]);
    }
  });
  it('as músicas primeiro, e as comuns completam', () => {
    const { sequencias } = montarLigacoes([{ titulo: 'Aurora', tom: 'D', acordes: ['D', 'D7', 'G', 'A', 'Bm', 'G'] }, { titulo: 'Um só', tom: 'D', acordes: ['D'] }]);
    expect(sequencias.map((s) => [s.musica, s.tom, s.trocas.length])).toEqual([['Aurora', 'D', 3], [null, 'C', 3], [null, 'G', 3]]);
  });
});

describe.skipIf(!temBanco)('ligar os acordes pela API', () => {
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
    expect((await app.inject({ url: '/v1/ligar-acordes/rodada' })).statusCode).toBe(401);
    const headers = { authorization: `Bearer ${await logar(app, enviador, `ligar-${randomUUID().slice(0, 8)}@exemplo.com`)}` };
    expect(RodadaLigar.parse((await app.inject({ url: '/v1/ligar-acordes/rodada', headers })).json()).sequencias).toHaveLength(3);
    const feito = await app.inject({ method: 'POST', url: '/v1/praticas-livres', headers, payload: { tipo: 'ligar', nota: 70 } });
    expect([feito.statusCode, feito.json()]).toEqual([201, { nota: 70, minutos: 2 }]);
  });
});
