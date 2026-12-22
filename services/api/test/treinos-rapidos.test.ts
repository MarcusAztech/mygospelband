import { randomUUID } from 'node:crypto';
import { TreinosRapidos } from '@mgb/contratos';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { diaLocal, somarDias } from '../src/conteudo/dia.js';
import { comContexto, criarBanco, type Banco } from '../src/db/cliente.js';
import { praticas } from '../src/db/esquema/index.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

describe.skipIf(!temBanco)('treinos rápidos', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const ver = async (token: string) => TreinosRapidos.parse((await pedir(token, 'GET', '/praticas-livres')).json());
  beforeAll(async () => {
    await prepararCenario();
    const c = criarBanco(URL_APP!);
    banco = c.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await c.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('mostra nível, última nota e vezes de cada um, só da própria pessoa, e sugere o mais parado', async () => {
    expect((await app.inject({ url: '/v1/praticas-livres' })).statusCode).toBe(401);
    const [ana, bia] = await Promise.all(['a', 'b'].map((x) => logar(app, enviador, `rapidos-${x}-${randomUUID().slice(0, 8)}@exemplo.com`)));
    const nada = await ver(ana!);
    expect(nada.itens.map((i) => [i.tipo, i.nivel, i.ultima, i.vezes])).toEqual([
      ['ouvido', 1, null, 0], ['ritmo', 1, null, 0], ['pulso', 1, null, 0], ['leitura', 1, null, 0], ['tom', 1, null, 0], ['escalas', null, null, 0], ['trocas', null, null, 0], ['graus', null, null, 0], ['vozes', null, null, 0], ['aquecer', null, null, 0],
    ]);
    expect(nada.sugestao).toBe('ouvido');

    const fazer = async (tipo: string, nota: number, nivel?: number) => expect((await pedir(ana!, 'POST', '/praticas-livres', { tipo, nota, ...(nivel ? { nivel } : {}) })).statusCode).toBe(201);
    await fazer('ouvido', 60, 1); await fazer('ouvido', 90, 1); await fazer('ouvido', 85, 1);
    await fazer('ritmo', 40, 3);
    const hoje = diaLocal(new Date());
    const depois = await ver(ana!);
    const de = (r: TreinosRapidos, tipo: string) => r.itens.find((i) => i.tipo === tipo)!;
    expect(de(depois, 'ouvido')).toEqual({ tipo: 'ouvido', minutos: 5, nivel: 2, ultima: { nota: 85, dia: hoje }, vezes: 3 });
    expect(de(depois, 'ritmo')).toMatchObject({ nivel: 3, ultima: { nota: 40 }, vezes: 1 });
    // Os que nunca foram feitos vêm antes.
    expect(depois.sugestao).toBe('pulso');

    for (const t of ['pulso', 'leitura', 'tom', 'escalas', 'trocas', 'graus', 'vozes', 'aquecer']) await fazer(t, 70);
    expect((await ver(ana!)).sugestao).toBeNull();
    // O mais parado é o de dias atrás.
    const { id } = (await pedir(ana!, 'GET', '/eu')).json().usuario;
    for (const [aulaId, dias] of [['ritmo-3', 2], ['graus', 5]] as const) {
      await comContexto(banco, { usuarioId: id }, (tx) => tx.update(praticas).set({ dia: somarDias(hoje, -dias) }).where(and(eq(praticas.usuarioId, id), eq(praticas.aulaId, aulaId))));
    }
    expect((await ver(ana!)).sugestao).toBe('graus');
    expect((await ver(bia!)).itens.every((i) => i.vezes === 0)).toBe(true);
  });
});
