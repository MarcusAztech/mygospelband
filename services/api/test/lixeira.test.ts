import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('lixeira de encontros', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let musico: string; let igreja: string; let membro: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const c = criarBanco(URL_APP!);
    app = await criarApp({ banco: c.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, urlPublica: 'https://app.teste', push: { enviador: push } });
    fechar = async () => { await app.close(); await c.pool.end(); };
    lider = await logar(app, enviador, `lixo-lider-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `lixo-musico-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Lixeira ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    await pedir(musico, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/lixo-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
  });
  afterAll(async () => { await fechar?.(); });

  it('apagar guarda o encontro; restaurar devolve escala, tarefas e repertório com os mesmos ids', async () => {
    const data = new Date(Date.now() + 5 * 86400_000).toISOString();
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data, local: 'Templo', tipo: 'ensaio', titulo: 'Ensaio de Natal' })).json().id as string;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membro, funcao: 'Baixo' });
    const escalaId = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((c: { id: string }) => c.id === culto).escala[0].id as string;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/tarefas`, { texto: 'Levar os cabos' });
    const musicaId = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Noite feliz', origemDeclarada: 'teste' })).json().id as string;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId, tom: 'C' }] })).statusCode).toBe(200);

    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/cultos/${culto}`)).statusCode).toBe(204);
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/lixeira`)).statusCode).toBe(403);
    const lixo = (await pedir(lider, 'GET', `/igrejas/${igreja}/lixeira`)).json().itens;
    expect(lixo).toEqual([expect.objectContaining({ id: culto, tipo: 'ensaio', titulo: 'Ensaio de Natal', escalados: 1 })]);
    expect(lixo[0].apagadoPor).toBeTruthy();

    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/lixeira/${culto}/restaurar`)).statusCode).toBe(403);
    enviador.mensagens.length = 0; push.enviados.length = 0;
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/lixeira/${culto}/restaurar`);
    expect(r.json()).toEqual({ cultoId: culto, escalas: 1, semVolta: 0, repertorio: true, avisados: 1 });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(enviador.mensagens.map((m) => m.assunto)).toEqual([expect.stringMatching(/^Voltou: “Ensaio de Natal” de .* não foi cancelado$/)]);
    expect(enviador.mensagens[0]!.texto).toContain('Você continua na escala (Baixo)');
    const carga = push.enviados.find((e) => e.endpoint.endsWith(`lixo-${rodada}`))?.carga as { titulo: string; url: string } | undefined;
    expect(carga).toMatchObject({ titulo: 'Não foi cancelado', url: `/culto/${culto}?igrejaId=${igreja}` });
    const lista = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    const volta = lista.find((c: { id: string }) => c.id === culto);
    expect(volta).toMatchObject({ tipo: 'ensaio', titulo: 'Ensaio de Natal', local: 'Templo' });
    expect(volta.escala.map((e: { id: string }) => e.id)).toEqual([escalaId]);
    expect(volta.repertorio.map((m: { titulo: string }) => m.titulo)).toEqual(['Noite feliz']);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/tarefas`)).json().itens.map((t: { texto: string }) => t.texto)).toEqual(['Levar os cabos']);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/lixeira`)).json().itens).toEqual([]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/lixeira/${culto}/restaurar`)).statusCode).toBe(404);
    const historico = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(historico.find((f: string) => f.includes('lixeira'))).toMatch(/trouxe de volta da lixeira/);
  });

  it('quem saiu da igreja não volta para a escala', async () => {
    const outro = await logar(app, enviador, `lixo-outro-${rodada}@exemplo.com`);
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(outro, 'POST', '/convites/aceitar', { codigo });
    const outroId = (await pedir(outro, 'GET', '/eu')).json().usuario.id;
    const mOutro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { usuarioId: string }) => m.usuarioId === outroId).id;
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 9 * 86400_000).toISOString() })).json().id as string;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membro, funcao: 'Voz' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: mOutro, funcao: 'Teclado' });
    await pedir(lider, 'DELETE', `/igrejas/${igreja}/cultos/${culto}`);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/membros/${mOutro}`)).statusCode).toBeLessThan(300);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/lixeira/${culto}/restaurar`)).json())
      .toEqual({ cultoId: culto, escalas: 1, semVolta: 1, repertorio: false, avisados: 1 });
  });

  it('ministério apagado volta com pessoas, lugares fixos, conversa e encontros', async () => {
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da tarde' })).json().id as string;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: membro, instrumentos: ['baixo'] }] })).statusCode).toBe(200);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min}/escalas-fixas`, { membroId: membro, instrumento: 'baixo', recorrencia: 'FREQ=WEEKLY;BYDAY=SU' })).statusCode).toBeLessThan(300);
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'Bora ensaiar sábado' })).statusCode).toBeLessThan(300);
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 6 * 86400_000).toISOString(), ministerioId: min })).json().id as string;

    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/ministerios/${min}`)).statusCode).toBe(204);
    const lixo = (await pedir(lider, 'GET', `/igrejas/${igreja}/lixeira`)).json();
    expect(lixo.ministerios).toEqual([expect.objectContaining({ id: min, nome: 'Banda da tarde', pessoas: 1, mensagens: 1 })]);
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/lixeira/ministerios/${min}/restaurar`)).statusCode).toBe(403);

    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/lixeira/ministerios/${min}/restaurar`);
    expect(r.json()).toEqual({ ministerioId: min, pessoas: 1, semVolta: 0, mensagens: 1, encontros: 1 });
    const conversa = (await pedir(musico, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json();
    expect(conversa.itens.map((m: { texto: string }) => m.texto)).toEqual(['Bora ensaiar sábado']);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/escalas-fixas`)).json().itens).toHaveLength(1);
    const lista = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    expect(lista.find((c: { id: string }) => c.id === culto).ministerioId).toBe(min);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/lixeira`)).json().ministerios).toEqual([]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/lixeira/ministerios/${min}/restaurar`)).statusCode).toBe(404);
    const historico = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(historico).toContain('trouxe de volta da lixeira o ministério Banda da tarde');
    expect(historico).toContain('apagou o ministério Banda da tarde');
  });
});
