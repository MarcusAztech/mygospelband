import { randomUUID } from 'node:crypto';
import type { Culto } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('confirmar todas as minhas escalas', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('confirma só as futuras, publicadas, pendentes e sem pedido de troca', async () => {
    const lider = await logar(app, enviador, `ct-lider-${rodada}@exemplo.com`);
    const ana = await logar(app, enviador, `ct-ana-${rodada}@exemplo.com`);
    const bia = await logar(app, enviador, `ct-bia-${rodada}@exemplo.com`);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Confirmar ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const idAna = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    const idBia = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const mAna = membros.find((m) => m.usuarioId === idAna)!.id;
    const mBia = membros.find((m) => m.usuarioId === idBia)!.id;
    const culto = async (d: number) => (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(d) })).json().id as string;
    const escalar = (c: string, corpo: object) => pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/escala`, corpo);
    const [c1, c2, c3, c4, passado] = [await culto(2), await culto(5), await culto(9), await culto(12), await culto(-3)];
    for (const c of [c1, c2, c3, c4, passado]) await escalar(c, { membroId: mAna, funcao: 'Voz' });
    await escalar(c1, { membroId: mBia, funcao: 'Baixo' });
    await escalar(c4, { membroId: mAna, funcao: 'Violão', rascunho: true });
    const ver = async () => ((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos?de=${encodeURIComponent(dia(-5))}&ate=${encodeURIComponent(dia(20))}`)).json().itens as Culto[]);
    const linhaDe = (cs: Culto[], c: string, funcao: string, usuario = idAna) => cs.find((x) => x.id === c)!.escala.find((e) => e.usuarioId === usuario && e.funcao === funcao)!;
    // c3: Ana pediu troca; c2: já tinha recusado.
    await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${linhaDe(await ver(), c3, 'Voz').id}/troca`, {});
    await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${linhaDe(await ver(), c2, 'Voz').id}/confirmacao`, { confirmacao: 'recusado' });

    const r = await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/confirmar-todas`);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ confirmadas: 2 });
    const cs = await ver();
    expect(linhaDe(cs, c1, 'Voz').confirmacao).toBe('confirmado');
    expect(linhaDe(cs, c2, 'Voz').confirmacao).toBe('recusado');
    expect(linhaDe(cs, c3, 'Voz').confirmacao).toBe('pendente');
    expect(linhaDe(cs, c4, 'Voz').confirmacao).toBe('confirmado');
    expect(linhaDe(cs, c4, 'Violão').confirmacao).toBe('pendente');
    expect(linhaDe(cs, passado, 'Voz').confirmacao).toBe('pendente');
    expect(linhaDe(cs, c1, 'Baixo', idBia).confirmacao).toBe('pendente');
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/confirmar-todas`)).json()).toEqual({ confirmadas: 0 });
  });
});
