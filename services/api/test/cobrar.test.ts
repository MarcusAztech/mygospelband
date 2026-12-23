import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { mensagensDeCobranca } from '../src/servicos/avisos.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('e-mail de cobrança', () => {
  it('junta as funções da pessoa e traz o link de responder', () => {
    const p = { usuario_id: '01a29aaf-544b-7744-9c42-90ec6fa8b7e1', email: 'bia@exemplo.com', nome: 'Bia Lima' };
    const ms = mensagensDeCobranca({
      igreja: 'Igreja Cen', quemCobra: 'Marcos',
      culto: { id: 'c', data: new Date('2026-12-27T22:00:00Z'), local: 'Templo', tipo_evento: 'culto', titulo: null },
      pessoas: [{ ...p, escala_id: 'e1', funcao: 'Voz' }, { ...p, escala_id: 'e2', funcao: 'Violão' }],
      urlPublica: 'https://app.exemplo.com', segredo: 'x',
    });
    expect(ms).toHaveLength(1);
    expect(ms[0]!.assunto).toBe('Falta você responder: Voz e Violão, domingo, 27 de dezembro, às 19:00');
    expect(ms[0]!.texto).toContain('Marcos está fechando a escala do culto da Igreja Cen');
    expect(ms[0]!.texto).toContain('https://app.exemplo.com/v1/avisos/escala/e1?t=');
  });
});

describe.skipIf(!temBanco)('cobrar quem não respondeu', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string;
  let igreja: string; let culto: string; let escalaBia: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `cb-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `cb-ana-${rodada}@exemplo.com`);
    bia = await logar(app, enviador, `cb-bia-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Cobrar ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const eu = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    const idAna = await eu(ana); const idBia = await eu(bia);
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86_400_000).toISOString() })).json().id;
    const membroAna = membros.find((m) => m.usuarioId === idAna)!.id;
    const membroBia = membros.find((m) => m.usuarioId === idBia)!.id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroAna, funcao: 'Teclado' });
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroBia, funcao: 'Voz' });
    escalaBia = r.json().escala.find((e: { membroId: string }) => e.membroId === membroBia).id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { convidado: { nome: 'Zé de fora' }, funcao: 'Baixo' });
    await pedir(bia, 'POST', `/igrejas/${igreja}/escalas/${escalaBia}/confirmacao`, { confirmacao: 'confirmado' });
    await pedir(ana, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/cb-ana-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(bia, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/cb-bia-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança cobra; e-mail só para quem está pendente; convidado volta pelo nome', async () => {
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/cobrar`)).statusCode).toBe(403);
    enviador.mensagens = [];
    push.enviados = [];
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/cobrar`);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ avisados: 1, semEmail: ['Zé de fora'], noCelular: 1 });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.map((e) => [e.endpoint.split('/').pop(), e.carga.titulo])).toEqual([[`cb-ana-${rodada}`, 'Falta você responder: Culto']]);
    expect(push.enviados[0]!.carga.url).toBe(`/culto/${culto}?igrejaId=${igreja}`);
    expect(enviador.mensagens.map((m) => m.para)).toEqual([`cb-ana-${rodada}@exemplo.com`]);
    expect(enviador.mensagens[0]!.assunto).toMatch(/^Falta você responder: Teclado/);
  });

  it('não cobra de novo logo em seguida e fica no histórico', async () => {
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/cobrar`);
    expect(r.statusCode).toBe(429);
    const h = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens as { frase: string }[];
    expect(h.some((i) => i.frase.startsWith('cobrou a resposta de 1 pessoa da escala'))).toBe(true);
  });
});
