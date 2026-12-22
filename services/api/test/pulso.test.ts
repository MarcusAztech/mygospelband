import { randomUUID } from 'node:crypto';
import { TreinoDePulso } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { treinoDePulso } from '../src/conteudo/pulso.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const musica = (titulo: string, bpm: number | null, compasso: string | null = '4/4') => ({ titulo, bpm, compasso });

describe('segurar o tempo sem o clique', () => {
  it('cada nível deixa mais tempo sem clique, e nunca passa de um minuto e meio', () => {
    const semClique = ([1, 2, 3] as const).map((n) => {
      const t = TreinoDePulso.parse(treinoDePulso(n, []));
      for (const a of t.andamentos) expect((t.vezes * (a.comClique + a.semClique) * a.pulsos * 60) / a.bpm, `${n} ${a.bpm}`).toBeLessThan(90);
      return t.andamentos[0]!.semClique / t.andamentos[0]!.comClique;
    });
    expect(semClique).toEqual([...semClique].sort((a, b) => a - b));
    expect(new Set(semClique).size).toBe(3);
  });
  it('usa o andamento das músicas, sem repetir, e pula o que falta ou não dá para bater', () => {
    const { andamentos } = treinoDePulso(1, [
      musica('Aurora', 72), musica('Igual', 72), musica('Sem BPM', null), musica('Rápida demais', 190), musica('Sete', 90, '7/8'), musica('Valsa', 72, '3/4'), musica('Sem compasso', 100, null),
    ]);
    expect(andamentos.map((a) => [a.titulo, a.bpm, a.pulsos])).toEqual([['Aurora', 72, 4], ['Valsa', 72, 3], ['Sem compasso', 100, 4]]);
  });
  it('sem música com BPM, traz um lento, um médio e um rápido', () => {
    expect(treinoDePulso(2, []).andamentos.map((a) => [a.titulo, a.bpm])).toEqual([[null, 60], [null, 80], [null, 110]]);
  });
  it('compasso de dois pulsos dura o dobro de compassos, para o silêncio não acabar logo', () => {
    const [seis, quatro] = treinoDePulso(1, [musica('Seis', 60, '6/8'), musica('Quatro', 60)]).andamentos;
    expect([seis!.pulsos, seis!.semClique, seis!.comClique]).toEqual([2, quatro!.semClique * 2, quatro!.comClique * 2]);
  });
});

describe.skipIf(!temBanco)('pulso pela API', () => {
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

  it('traz a música do culto, sobe de nível com as notas e conta no dia', async () => {
    expect((await app.inject({ url: '/v1/pulso' })).statusCode).toBe(401);
    const ana = await logar(app, enviador, `pulso-${randomUUID().slice(0, 8)}@exemplo.com`);
    const ver = async (q = '') => TreinoDePulso.parse((await pedir(ana, 'GET', `/pulso${q}`)).json());
    expect(await ver()).toMatchObject({ nivel: 1, andamentos: [{ titulo: null, bpm: 60 }, { bpm: 80 }, { bpm: 110 }] });
    expect((await ver('?nivel=3')).nivel).toBe(3);
    expect((await pedir(ana, 'GET', '/pulso?nivel=4')).statusCode).toBe(400);

    const { id } = (await pedir(ana, 'POST', '/igrejas', { nome: 'Igreja do Pulso' })).json();
    const m = (await pedir(ana, 'POST', `/igrejas/${id}/musicas`, { titulo: 'Canção da Ana', origemDeclarada: 'Composição', versao: { nome: 'Nossa', tom: 'G', bpm: 66, compasso: '6/8' } })).json();
    const culto = (await pedir(ana, 'POST', `/igrejas/${id}/cultos`, { data: new Date(Date.now() + 86_400_000).toISOString() })).json();
    const rep = await pedir(ana, 'PUT', `/igrejas/${id}/cultos/${culto.id}/repertorio`, { itens: [{ musicaId: m.id, versaoId: m.versoes[0].id, tom: 'G' }] });
    expect(rep.statusCode, rep.body).toBe(200);
    expect((await ver()).andamentos).toMatchObject([{ titulo: 'Canção da Ana', bpm: 66, compasso: '6/8', pulsos: 2 }]);

    for (const nota of [85, 90]) {
      const r = await pedir(ana, 'POST', '/praticas-livres', { tipo: 'pulso', nivel: 1, nota });
      expect([r.statusCode, r.json()]).toEqual([201, { nota, minutos: 1 }]);
    }
    expect((await ver()).nivel).toBe(2);
    const rapidos = (await pedir(ana, 'GET', '/praticas-livres')).json().itens;
    expect(rapidos.find((i: { tipo: string }) => i.tipo === 'pulso')).toMatchObject({ nivel: 2, vezes: 2, ultima: { nota: 90 } });
  });
});
