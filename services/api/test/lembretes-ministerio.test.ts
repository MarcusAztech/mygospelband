import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { diaLocal } from '../src/conteudo/dia.js';
import { rodarLembretesDoMinisterio } from '../src/servicos/lembretes-ministerio.js';
import { criarPush, EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('lembretes do ministério no celular', () => {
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

  it('equipamento atrasado e meta perto do prazo lembram a liderança; primeiros passos parados lembram a pessoa; cada um uma vez', async () => {
    const conta = (n: string) => logar(app, enviador, `lm-${n}-${rodada}@exemplo.com`);
    const [lider, ana, caio] = [await conta('lider'), await conta('ana'), await conta('caio')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Lembretes ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id as string;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membros.find((m) => m.usuarioId === anaId)!.id, instrumentos: ['violao'] },
    ] });
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/lm-ana-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/lm-lider-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const base = `/igrejas/${igreja}/ministerios/${min}`;
    const agora = new Date(Date.now() - (Date.now() % 86_400_000) + 15 * 3_600_000); // hoje, 12h em Brasília
    const dia = (n: number) => diaLocal(new Date(agora.getTime() + n * 86_400_000));
    const eq = (await pedir(lider, 'POST', `${base}/equipamentos`, { nome: `Mic ${rodada}` })).json();
    await pedir(lider, 'PATCH', `${base}/equipamentos/${eq.id}`, { estado: 'emprestado', nota: 'Jovens', devolverAte: dia(-2) });
    const meta = (await pedir(lider, 'POST', `${base}/metas`, { titulo: `Meta ${rodada}`, prazo: dia(2) })).json();
    await pedir(lider, 'POST', `${base}/metas`, { titulo: `Longe ${rodada}`, prazo: dia(20) });
    await pedir(lider, 'POST', `${base}/passos`, { titulo: 'Conhecer o repertório' });
    // A Ana entrou há 8 dias.
    const dono = criarBanco(URL_DONO!);
    await dono.banco.execute(sql`UPDATE ministerio_membros SET criado_em = now() - interval '8 days' WHERE ministerio_id = ${min}`);
    await dono.pool.end();

    const servico = criarPush(banco, { enviador: push, assunto: 'mailto:teste@exemplo.com' });
    const rodar = async (quando = agora) => {
      const antes = push.enviados.length;
      await rodarLembretesDoMinisterio(banco, { push: servico, limite: 500 }, quando);
      await new Promise((ok) => setTimeout(ok, 50));
      return push.enviados.slice(antes).filter((x) => x.endpoint.includes(rodada));
    };
    // De madrugada não sai nada.
    expect(await rodar(new Date(agora.getTime() - 10 * 3_600_000))).toHaveLength(0);
    const saiu = await rodar();
    const etiquetas = saiu.map((x) => `${x.endpoint.includes('lm-ana') ? 'ana' : 'lider'}:${x.carga.etiqueta}`).sort();
    expect(etiquetas).toEqual([`ana:lembrete-passos-${etiquetas.find((e) => e.startsWith('ana:'))!.split('lembrete-passos-')[1]}`,
      `lider:lembrete-equipamento-${eq.id}`, `lider:lembrete-meta-${meta.id}`].sort());
    // Não repete; mudar a data de devolver (e atrasar de novo) lembra outra vez.
    expect(await rodar()).toHaveLength(0);
    await pedir(lider, 'PATCH', `${base}/equipamentos/${eq.id}`, { devolverAte: dia(-1) });
    expect((await rodar()).map((x) => x.carga.etiqueta)).toEqual([`lembrete-equipamento-${eq.id}`]);
  });
});
