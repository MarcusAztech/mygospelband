import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { mensagensDePedidoDeTroca } from '../src/servicos/trocas.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('e-mail da troca', () => {
  it('diz quem não pode, a função, o recado e onde assumir', () => {
    const [m] = mensagensDePedidoDeTroca({
      igreja: 'Igreja Cen', funcao: 'Violão', quem: 'Ana Souza', recado: 'Viagem de trabalho',
      culto: { id: 'c', data: new Date('2026-12-27T22:00:00Z'), local: 'Templo', tipo_evento: 'culto', titulo: null },
      pessoas: [{ usuario_id: '01a29aaf-544b-7744-9c42-90ec6fa8b7e1', email: 'bia@exemplo.com', nome: 'Bia Lima' }],
      urlPublica: 'https://app.exemplo.com', segredo: 'x',
    });
    expect(m!.assunto).toBe('Precisa de Violão no culto de domingo, 27 de dezembro, às 19:00');
    expect(m!.texto).toContain('Ana Souza não pode tocar Violão no culto de domingo, 27 de dezembro, às 19:00 (Templo)');
    expect(m!.texto).toContain('Recado: “Viagem de trabalho”');
    expect(m!.texto).toContain('https://app.exemplo.com/trocas');
  });
});

describe.skipIf(!temBanco)('troca de escala', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  const push = new EnviadorPushMemoria();
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let caio: string;
  let igreja: string; let membroAna: string; let membroBia: string;
  let culto: string; let escalaAna: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `tr-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `tr-ana-${rodada}@exemplo.com`);
    bia = await logar(app, enviador, `tr-bia-${rodada}@exemplo.com`);
    caio = await logar(app, enviador, `tr-caio-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Troca ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/tr-ana-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(bia, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/tr-bia-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(caio, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/tr-caio-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(ana, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: ['violao'] });
    await pedir(bia, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: ['violao', 'voz'] });
    await pedir(caio, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: ['bateria'] });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const eu = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    const idAna = await eu(ana); const idBia = await eu(bia);
    membroAna = membros.find((m) => m.usuarioId === idAna)!.id;
    membroBia = membros.find((m) => m.usuarioId === idBia)!.id;
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86_400_000).toISOString(), local: 'Templo' })).json().id;
    escalaAna = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroAna, funcao: 'Violão' })).json()
      .escala.find((e: { membroId: string }) => e.membroId === membroAna).id;
  });
  afterAll(async () => { await fechar?.(); });

  it('só a própria pessoa pede troca; quem toca a função recebe e-mail', async () => {
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/escalas/${escalaAna}/troca`, {})).statusCode).toBe(404);
    enviador.mensagens = [];
    const r = await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${escalaAna}/troca`, { recado: 'Viagem' });
    expect(r.statusCode).toBe(200);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(enviador.mensagens.map((m) => m.para)).toEqual([`tr-bia-${rodada}@exemplo.com`]); // Caio toca bateria
    expect(push.enviados.map((e) => [e.endpoint.split('/').pop(), e.carga.titulo])).toEqual([[`tr-bia-${rodada}`, 'Alguém assume Violão?']]);
    const lista = (await pedir(bia, 'GET', `/igrejas/${igreja}/trocas`)).json().itens;
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ escalaId: escalaAna, funcao: 'Violão', recado: 'Viagem', minha: false, possoAssumir: true });
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/trocas`)).json().itens[0].possoAssumir).toBe(false);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/trocas`)).json().itens[0]).toMatchObject({ minha: true, possoAssumir: false });
    const c = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((x: { id: string }) => x.id === culto);
    expect(c.escala[0].troca).toMatchObject({ recado: 'Viagem' });
  });

  it('quem assume primeiro fica com a vaga, já confirmado; quem pediu recebe e-mail', async () => {
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${escalaAna}/assumir`)).statusCode).toBe(404);
    enviador.mensagens = [];
    push.enviados.length = 0;
    const r = await pedir(bia, 'POST', `/igrejas/${igreja}/escalas/${escalaAna}/assumir`);
    expect(r.statusCode).toBe(200);
    expect((await pedir(caio, 'POST', `/igrejas/${igreja}/escalas/${escalaAna}/assumir`)).statusCode).toBe(404);
    const c = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((x: { id: string }) => x.id === culto);
    expect(c.escala[0]).toMatchObject({ membroId: membroBia, confirmacao: 'confirmado', troca: null });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(enviador.mensagens.map((m) => m.para)).toEqual([`tr-ana-${rodada}@exemplo.com`]);
    expect(enviador.mensagens[0]!.assunto).toMatch(/ assumiu seu lugar no culto de /);
    expect(push.enviados.map((e) => [e.endpoint.split('/').pop(), e.carga.titulo])).toEqual([[`tr-ana-${rodada}`, 'Sua vaga foi assumida']]);
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(hist.some((f: string) => f.startsWith('assumiu Violão no lugar de '))).toBe(true);
    expect(hist.some((f: string) => f.startsWith('pediu troca em Violão de '))).toBe(true);
  });

  it('desistir da troca e não assumir em dobro', async () => {
    const e2 = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroAna, funcao: 'Violão' })).json()
      .escala.find((e: { membroId: string; funcao: string }) => e.membroId === membroAna).id;
    await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${e2}/troca`, {});
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/escalas/${e2}/assumir`)).statusCode).toBe(409); // Bia já toca violão nesse culto
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/escalas/${e2}/troca`)).statusCode).toBe(204);
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/escalas/${e2}/troca`)).statusCode).toBe(404);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/trocas`)).json().itens).toEqual([]);
  });
});
