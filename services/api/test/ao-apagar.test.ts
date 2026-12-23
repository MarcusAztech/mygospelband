import { randomUUID } from 'node:crypto';
import { corpoDeBoasVindas, frasesAoApagar, frasesAoRemover, mostrarBoasVindas } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('frases do que some ao apagar um ministério', () => {
  it('deixa de fora o que é zero e acerta o plural', () => {
    expect(frasesAoApagar({ nome: 'Louvor', pessoas: 1, mensagens: 12, lugaresFixos: 0, pedidos: 2, encontrosFuturos: 1, equipes: 0 })).toEqual({
      somem: ['1 pessoa sai do ministério (continuam na igreja)', '12 mensagens da conversa', '2 pedidos para entrar'],
      ficam: ['1 encontro marcado continua, com a escala, sem ministério'],
    });
    expect(frasesAoApagar({ nome: 'X', pessoas: 0, mensagens: 0, lugaresFixos: 0, pedidos: 0, encontrosFuturos: 0, equipes: 0 })).toEqual({ somem: [], ficam: [] });
  });
});

describe('boas-vindas do ministério', () => {
  it('usa o recado curto ou o texto padrão, e mostra o cartão por 14 dias', () => {
    expect(corpoDeBoasVindas(null, 'padrão')).toBe('padrão');
    expect(corpoDeBoasVindas('   ', 'padrão')).toBe('padrão');
    const longo = corpoDeBoasVindas('palavra '.repeat(40), 'p');
    expect(longo.length).toBeLessThanOrEqual(139);
    expect(longo.endsWith('palavra…')).toBe(true);
    const agora = new Date('2026-12-23T12:00:00Z');
    expect(mostrarBoasVindas('2026-12-10T12:00:00Z', agora)).toBe(true);
    expect(mostrarBoasVindas('2026-12-08T11:00:00Z', agora)).toBe(false);
    expect(mostrarBoasVindas(undefined, agora)).toBe(false);
  });
});

describe('frases do que some ao tirar alguém da igreja', () => {
  it('lista encontros, ministérios, lugares fixos e tarefas', () => {
    const e = { cultoId: '01a2a049-74f2-7262-aa0e-b5b7ba9b536d', data: '2026-12-28T22:00:00.000Z', tipo: 'culto' as const, titulo: null, funcao: 'Baixo' };
    expect(frasesAoRemover({ nome: 'Bia', escalasFuturas: [e, e], ministerios: ['Louvor'], lugaresFixos: 1, tarefas: 0 })).toEqual([
      'Sai de 2 encontros marcados: a vaga fica aberta', 'Sai do ministério Louvor', '1 lugar fixo deixa de valer',
    ]);
  });
});

describe.skipIf(!temBanco)('o que some ao apagar um ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const c = criarBanco(URL_APP!);
    app = await criarApp({ banco: c.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await c.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('conta pessoas, conversa e encontros; só a liderança vê', async () => {
    const lider = await logar(app, enviador, `apagar-lider-${rodada}@exemplo.com`);
    const musico = await logar(app, enviador, `apagar-musico-${rodada}@exemplo.com`);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Apagar ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda jovem' })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: membro, instrumentos: ['baixo'] }] })).statusCode).toBe(200);
    await pedir(musico, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'Ensaio às 19h' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86400_000).toISOString(), ministerioId: min });

    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/ministerios/${min}/ao-apagar`)).statusCode).toBe(403);
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/ao-apagar`);
    expect(r.json()).toEqual({ nome: 'Banda jovem', pessoas: 1, mensagens: 1, lugaresFixos: 0, pedidos: 0, encontrosFuturos: 1, equipes: 0 });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${randomUUID()}/ao-apagar`)).statusCode).toBe(404);
  });

  it('tirar alguém da igreja: mostra antes o que some e avisa a liderança da vaga aberta', async () => {
    const lider = await logar(app, enviador, `rem-lider-${rodada}@exemplo.com`);
    const outro = await logar(app, enviador, `rem-outro-${rodada}@exemplo.com`);
    const musico = await logar(app, enviador, `rem-musico-${rodada}@exemplo.com`);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Remover ${rodada}` })).json().id;
    for (const t of [outro, musico]) {
      const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
      await pedir(t, 'POST', '/convites/aceitar', { codigo });
    }
    const lista = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; papel: string; usuarioId: string }[];
    const euMusico = (await pedir(musico, 'GET', '/eu')).json().usuario.id;
    const membro = lista.find((m) => m.usuarioId === euMusico)!.id;
    const outroMembro = lista.find((m) => m.papel === 'musico' && m.usuarioId !== euMusico)!.id;
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/rem-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86400_000).toISOString() })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membro, funcao: 'Baixo' });

    expect((await pedir(outro, 'GET', `/igrejas/${igreja}/membros/${membro}/ao-remover`)).statusCode).toBe(403);
    const proprio = (await pedir(musico, 'GET', `/igrejas/${igreja}/membros/${membro}/ao-remover`)).json();
    expect(proprio).toMatchObject({ escalasFuturas: [{ cultoId: culto, funcao: 'Baixo', tipo: 'culto' }], lugaresFixos: 0, tarefas: 0 });
    expect(proprio.ministerios).toEqual(expect.any(Array));
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/membros/${outroMembro}/ao-remover`)).json().escalasFuturas).toEqual([]);

    push.enviados.length = 0;
    expect((await pedir(musico, 'DELETE', `/igrejas/${igreja}/membros/${membro}`)).statusCode).toBe(204);
    await new Promise((ok) => setTimeout(ok, 50));
    const carga = push.enviados.find((e) => e.endpoint.endsWith(`rem-${rodada}`))?.carga as { titulo: string; corpo: string; url: string } | undefined;
    expect(carga?.titulo).toMatch(/saiu da igreja$/);
    expect(carga?.corpo).toMatch(/^Ficou vaga de Baixo em /);
    expect(carga?.url).toBe(`/culto/${culto}?igrejaId=${igreja}`);
  });

  it('cria um ministério parecido com outro, com ou sem as pessoas', async () => {
    const lider = await logar(app, enviador, `dup-lider-${rodada}@exemplo.com`);
    const musico = await logar(app, enviador, `dup-musico-${rodada}@exemplo.com`);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Duplicar ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    const base = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, {
      nome: 'Banda da manhã', local: 'Templo', encontros: [{ dia: 0, hora: '09:00', nome: 'Culto da manhã' }], vagas: [{ instrumento: 'baixo', quantidade: 1 }],
    })).json();
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${base.id}/membros`, { membros: [{ membroId: membro, instrumentos: ['baixo'] }] });
    const links = [{ titulo: 'Pasta das cifras', url: 'https://drive.google.com/pasta' }];
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${base.id}`, { nome: 'Banda da manhã', links })).json().links).toEqual(links);
    const fixar = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${base.id}/conversa`, { texto: 'Ensaio sábado' })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${base.id}/conversa/fixada`, { mensagemId: fixar })).statusCode).toBe(200);

    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/ministerios/${base.id}/duplicar`, { nome: 'Banda da noite' })).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${base.id}/duplicar`, { nome: 'banda da manhã' })).statusCode).toBe(409);
    const sem = await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${base.id}/duplicar`, { nome: 'Banda da noite' });
    expect(sem.statusCode).toBe(201);
    expect(sem.json()).toMatchObject({ nome: 'Banda da noite', local: 'Templo', encontros: [{ dia: 0, hora: '09:00', nome: 'Culto da manhã' }], vagas: [{ instrumento: 'baixo', quantidade: 1 }], links, membros: [] });
    // A mensagem fixada é da conversa do original e não aparece no novo.
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${sem.json().id}/conversa`)).json().fixada).toBeNull();
    const com = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${base.id}/duplicar`, { nome: 'Banda jovem', comPessoas: true })).json();
    expect(com.membros.map((m: { membroId: string; instrumentos: string[] }) => [m.membroId, m.instrumentos])).toEqual([[membro, ['baixo']]]);
    const historico = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(historico).toContain('criou o ministério Banda jovem a partir de Banda da manhã');
    const pessoas = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; ministerios: string[] }[];
    expect(pessoas.find((p) => p.id === membro)!.ministerios).toEqual(expect.arrayContaining(['Banda da manhã', 'Banda jovem']));
  });
});
