import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { passosDaSemana } from '../src/servicos/passos-ministerio.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('primeiros passos no ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: ReturnType<typeof criarBanco>['banco'];
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('a liderança define; cada um marca os seus; quem termina, a liderança fica sabendo', async () => {
    const conta = (n: string) => logar(app, enviador, `ps-${n}-${rodada}@exemplo.com`);
    const [lider, ana, caio] = [await conta('lider'), await conta('ana'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Passos ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id as string;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membros.find((m) => m.usuarioId === anaId)!.id, instrumentos: ['violao'] },
    ] });
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/ps-lider-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const url = `/igrejas/${igreja}/ministerios/${min}/passos`;

    // Ana é do ministério mas não lidera: não cria. Caio nem vê.
    expect((await pedir(ana, 'POST', url, { titulo: 'Conhecer o repertório' })).statusCode).toBe(403);
    expect((await pedir(caio, 'GET', url)).statusCode).toBe(404);

    const p1 = (await pedir(lider, 'POST', url, { titulo: '  Conhecer o repertório ' })).json();
    expect(p1).toMatchObject({ titulo: 'Conhecer o repertório', ordem: 0, feito: false, quantosFizeram: 0 });
    const p2 = (await pedir(lider, 'POST', url, { titulo: 'Ir a um ensaio' })).json();
    expect(p2.ordem).toBe(1);

    // Ana vê sem o "quantos fizeram"; quem é de fora não marca.
    const daAna = (await pedir(ana, 'GET', url)).json();
    expect(daAna).toMatchObject({ lideranca: false, doMinisterio: true });
    expect(daAna.itens.map((p: { titulo: string; quantosFizeram: number | null }) => [p.titulo, p.quantosFizeram]))
      .toEqual([['Conhecer o repertório', null], ['Ir a um ensaio', null]]);
    expect((await pedir(caio, 'PUT', `${url}/${p1.id}/feito`)).statusCode).toBe(404);

    // Ana marca o primeiro: nada de aviso ainda; marca de novo não duplica.
    push.enviados.length = 0;
    expect((await pedir(ana, 'PUT', `${url}/${p1.id}/feito`)).json().feito).toBe(true);
    expect((await pedir(ana, 'PUT', `${url}/${p1.id}/feito`)).json().feito).toBe(true);
    expect((await pedir(lider, 'GET', url)).json().itens[0].quantosFizeram).toBe(1);
    expect((await pedir(lider, 'GET', `${url}/pessoas`)).json()).toEqual({ total: 2, itens: [{ usuarioId: anaId, nome: expect.any(String), feitos: 1 }] });
    expect((await pedir(ana, 'GET', `${url}/pessoas`)).statusCode).toBe(404);
    // No Hoje da Ana: o próximo que falta. No resumo da liderança: a Ana ainda não fez todos.
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/passos`)).json().itens)
      .toEqual([{ ministerioId: min, ministerio: 'Louvor', feitos: 1, total: 2, proximo: { id: p2.id, titulo: 'Ir a um ensaio' } }]);
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/eu/passos`)).json().itens).toEqual([]);
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id as string;
    const resumo = await comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => passosDaSemana(tx));
    expect(resumo).toHaveLength(1);
    expect(resumo[0]).toMatch(/^Louvor: 1 de 1 ainda não fez todos os primeiros passos \(.+\)\.$/);
    expect(await comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) => passosDaSemana(tx))).toEqual([]);
    // O último que faltava: a liderança é avisada, uma vez.
    await pedir(ana, 'PUT', `${url}/${p2.id}/feito`);
    await new Promise((r) => setTimeout(r, 50));
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/passos`)).json().itens).toEqual([]);
    expect(await comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => passosDaSemana(tx))).toEqual([]);
    expect(push.enviados.filter((e) => e.endpoint.includes(`ps-lider-${rodada}`))).toHaveLength(1);

    // Desmarcar; a liderança não vê o que é da Ana como dela, e não desmarca pela Ana.
    expect((await pedir(ana, 'DELETE', `${url}/${p2.id}/feito`)).json().feito).toBe(false);
    await pedir(lider, 'DELETE', `${url}/${p1.id}/feito`);
    expect((await pedir(ana, 'GET', url)).json().itens.map((p: { feito: boolean }) => p.feito)).toEqual([true, false]);

    // Copiar para outro ministério: só quem lidera os dois; não repete o que já existe.
    const min2 = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Coral' })).json().id;
    const url2 = `/igrejas/${igreja}/ministerios/${min2}/passos`;
    await pedir(lider, 'POST', url2, { titulo: 'ir a um ensaio' });
    expect((await pedir(ana, 'POST', `${url2}/copiar`, { deMinisterioId: min })).statusCode).toBe(404);
    const copiado = (await pedir(lider, 'POST', `${url2}/copiar`, { deMinisterioId: min })).json();
    expect(copiado.itens.map((p: { titulo: string; ordem: number }) => [p.titulo, p.ordem])).toEqual([['ir a um ensaio', 0], ['Conhecer o repertório', 1]]);
    expect((await pedir(lider, 'POST', `${url2}/copiar`, { deMinisterioId: min })).json().itens).toHaveLength(2);
    expect((await pedir(lider, 'POST', `${url2}/copiar`, { deMinisterioId: min2 })).statusCode).toBe(404);

    // Mudar ordem e apagar (some o que foi marcado).
    expect((await pedir(lider, 'PATCH', `${url}/${p2.id}`, { ordem: 0, titulo: 'Ir a um ensaio de quinta' })).json()).toMatchObject({ ordem: 0, titulo: 'Ir a um ensaio de quinta' });
    expect((await pedir(ana, 'PATCH', `${url}/${p2.id}`, { ordem: 5 })).statusCode).toBe(403);
    expect((await pedir(ana, 'DELETE', `${url}/${p1.id}`)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', `${url}/${p1.id}`)).statusCode).toBe(204);
    expect((await pedir(ana, 'GET', url)).json().itens.map((p: { titulo: string }) => p.titulo)).toEqual(['Ir a um ensaio de quinta']);
    const { rows } = await comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) =>
      tx.execute(sql`SELECT count(*)::int AS n FROM ministerio_passos_feitos WHERE usuario_id = ${anaId}`));
    expect(rows[0]).toEqual({ n: 0 });
  });
});
