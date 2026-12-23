import { randomUUID } from 'node:crypto';
import { proximaRevisao } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { diaLocal } from '../src/conteudo/dia.js';
import { equipamentosComProblema } from '../src/servicos/equipamentos.js';
import { rodarLembretesDoMinisterio } from '../src/servicos/lembretes-ministerio.js';
import { csvDosEquipamentos } from '../src/servicos/planilha.js';
import { criarPush, EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('próxima revisão', () => {
  it('soma os meses e cai no fim do mês quando o dia não existe', () => {
    expect(proximaRevisao('2026-01-15', 3)).toBe('2026-04-15');
    expect(proximaRevisao('2026-11-30', 3)).toBe('2027-02-28');
    expect(proximaRevisao('2026-12-01', 12)).toBe('2027-12-01');
    expect(proximaRevisao(null, 3)).toBeNull();
    expect(proximaRevisao('2026-01-15', null)).toBeNull();
  });
});

describe.skipIf(!temBanco)('revisão periódica dos equipamentos', () => {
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

  it('a liderança liga a revisão, vê quando vence, recebe um lembrete e marca como feita', async () => {
    const conta = (n: string) => logar(app, enviador, `rv-${n}-${rodada}@exemplo.com`);
    const [lider, ana] = [await conta('lider'), await conta('ana')];
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Revisão ${rodada}` })).json().id;
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id as string;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id as string;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: membros.find((m) => m.usuarioId === anaId)!.id, instrumentos: ['violao'] },
    ] });
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/rv-lider-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    const base = `/igrejas/${igreja}/ministerios/${min}/equipamentos`;
    const violao = (await pedir(lider, 'POST', base, { nome: `Violão ${rodada}` })).json();
    const cabo = (await pedir(lider, 'POST', base, { nome: `Cabo ${rodada}` })).json();
    expect(violao).toMatchObject({ revisarCadaMeses: null, revisadoEm: null, revisarEm: null });

    // Sem revisão ligada não há o que marcar; só a liderança liga.
    expect((await pedir(lider, 'POST', `${base}/${cabo.id}/revisado`)).statusCode).toBe(409);
    expect((await pedir(ana, 'PATCH', `${base}/${violao.id}`, { revisarCadaMeses: 3 })).statusCode).toBe(403);
    const hoje = diaLocal(new Date());
    const ligado = (await pedir(lider, 'PATCH', `${base}/${violao.id}`, { revisarCadaMeses: 3 })).json();
    expect(ligado).toMatchObject({ revisarCadaMeses: 3, revisadoEm: hoje, revisarEm: proximaRevisao(hoje, 3) });
    expect((await pedir(lider, 'PATCH', `${base}/${violao.id}`, { revisarCadaMeses: 30 })).statusCode).toBe(400);
    expect((await pedir(lider, 'GET', base)).json().revisaoVencida).toBe(0);

    // A última revisão foi há 4 meses: venceu.
    const dono = criarBanco(URL_DONO!);
    await dono.banco.execute(sql`UPDATE ministerio_equipamentos SET revisado_em = current_date - interval '4 months' WHERE id = ${violao.id}`);
    await dono.pool.end();
    const lista = (await pedir(ana, 'GET', base)).json();
    expect(lista.revisaoVencida).toBe(1);
    expect(csvDosEquipamentos(lista.itens)).toContain('Próxima revisão');
    const resumo = await comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => equipamentosComProblema(tx));
    expect(resumo.find((f) => f.includes(`Violão ${rodada}`))).toMatch(/revisão vencida desde/);

    const servico = criarPush(banco, { enviador: push, assunto: 'mailto:teste@exemplo.com' });
    const meioDia = new Date(Date.now() - (Date.now() % 86_400_000) + 15 * 3_600_000);
    const rodar = async () => {
      const antes = push.enviados.length;
      await rodarLembretesDoMinisterio(banco, { push: servico, limite: 500 }, meioDia);
      await new Promise((ok) => setTimeout(ok, 50));
      return push.enviados.slice(antes).filter((x) => x.endpoint.includes(rodada)).map((x) => x.carga.etiqueta);
    };
    expect(await rodar()).toEqual([`lembrete-revisao-${violao.id}`]);
    expect(await rodar()).toEqual([]);

    // Só a liderança marca; marcar conta de hoje e zera o vencido.
    expect((await pedir(ana, 'POST', `${base}/${violao.id}/revisado`)).statusCode).toBe(403);
    const feito = (await pedir(lider, 'POST', `${base}/${violao.id}/revisado`)).json();
    expect(feito).toMatchObject({ revisadoEm: hoje, revisarEm: proximaRevisao(hoje, 3) });
    expect((await pedir(lider, 'GET', base)).json().revisaoVencida).toBe(0);

    // Desligar mantém a data da última revisão, sem próxima.
    expect((await pedir(lider, 'PATCH', `${base}/${violao.id}`, { revisarCadaMeses: null })).json())
      .toMatchObject({ revisarCadaMeses: null, revisadoEm: hoje, revisarEm: null });
  });
});
