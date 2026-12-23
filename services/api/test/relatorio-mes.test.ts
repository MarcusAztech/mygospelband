import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('relatório do mês do ministério', () => {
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

  it('a liderança vê o mês do ministério, em JSON e em planilha', async () => {
    const conta = (n: string) => logar(app, enviador, `rm-${n}-${rodada}@exemplo.com`);
    const [lider, ana, caio] = [await conta('lider'), await conta('ana'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Relatorio ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id as string;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membros.find((m) => m.usuarioId === anaId)!.id, instrumentos: ['violao'] },
    ] });
    const base = `/igrejas/${igreja}/ministerios/${min}`;
    const meta = (await pedir(lider, 'POST', `${base}/metas`, { titulo: 'Aprender 2 músicas novas', total: 2 })).json();
    await pedir(lider, 'PATCH', `${base}/metas/${meta.id}`, { feitos: 2 });
    await pedir(lider, 'POST', `${base}/metas`, { titulo: 'Ensaio geral todo mês' });
    const eq = (await pedir(lider, 'POST', `${base}/equipamentos`, { nome: 'Cabo P10' })).json();
    await pedir(ana, 'POST', `${base}/equipamentos/${eq.id}/defeito`, { nota: 'Chiando' });
    const passo = (await pedir(lider, 'POST', `${base}/passos`, { titulo: 'Conhecer o repertório' })).json();
    await pedir(ana, 'PUT', `${base}/passos/${passo.id}/feito`);
    const cordas = (await pedir(ana, 'POST', `${base}/compras`, { item: 'Cordas', valorCentavos: 4590 })).json();
    await pedir(lider, 'PATCH', `${base}/compras/${cordas.id}`, { estado: 'comprado' });
    await pedir(ana, 'POST', `${base}/compras`, { item: 'Pilhas' });

    // Só a liderança; quem é de fora nem vê; mês do futuro não.
    expect((await pedir(ana, 'GET', `${base}/relatorio-mes`)).statusCode).toBe(403);
    expect((await pedir(caio, 'GET', `${base}/relatorio-mes`)).statusCode).toBe(404);
    expect((await pedir(lider, 'GET', `${base}/relatorio-mes?mes=2099-01`)).statusCode).toBe(400);

    const r = (await pedir(lider, 'GET', `${base}/relatorio-mes`)).json();
    expect(r).toMatchObject({
      ministerio: 'Louvor', entraram: [expect.any(String)], metasCumpridas: ['Aprender 2 músicas novas'], metasEmAndamento: 1,
      equipamentosComProblema: 1, equipamentosAtrasados: 0, equipamentosRevisao: 0, passosCompletos: 1, passosPessoas: 1,
      comprasNoMes: 1, comprasNoMesCentavos: 4590, comprasEsperando: 1,
    });
    expect(r.frases).toContain('Compras: 1 item comprado (R$ 45,90).');
    expect(r.frases).toContain('1 pedido de compra esperando a liderança.');
    expect(r.frases).toContain('Metas cumpridas: "Aprender 2 músicas novas" 🎉');
    expect(r.frases).toContain('Primeiros passos: 1 de 1 pessoa fez todos.');
    expect(r.frases).toContain('Equipamentos: 1 com problema.');

    const csv = await pedir(lider, 'GET', `${base}/relatorio-mes/planilha`);
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-disposition']).toMatch(/relatorio-louvor-\d{4}-\d{2}\.csv/);
    expect(csv.body).toContain('Metas cumpridas;Aprender 2 músicas novas');
    expect((await pedir(ana, 'GET', `${base}/relatorio-mes/planilha`)).statusCode).toBe(403);
  });
});
