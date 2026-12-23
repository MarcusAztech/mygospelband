import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import pg from 'pg';
import { criarPush, EnviadorPushMemoria } from '../src/servicos/push.js';
import { rodarRecadosAgendados } from '../src/servicos/recados.js';
import { criarBanco, comContexto } from '../src/db/cliente.js';
import { recados, recadosLidos, recadosReacoes } from '../src/db/esquema/index.js';
import { migrar } from '../src/db/migrar.js';
import { mensagensDoRecado } from '../src/servicos/avisos.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('e-mail do recado', () => {
  it('assunto curto, recado inteiro no corpo e link para parar', () => {
    const [m] = mensagensDoRecado({
      igreja: 'Igreja Cen', autor: 'Marcos Lima', texto: 'Ensaio geral sábado às 15h. Tragam as cifras impressas, por favor, e cheguem cedo.',
      pessoas: [{ usuario_id: '01a29aaf-544b-7744-9c42-90ec6fa8b7e1', email: 'ana@exemplo.com', nome: 'Ana Souza' }],
      urlPublica: 'https://app.exemplo.com/', segredo: 'x',
    });
    expect(m!.para).toBe('ana@exemplo.com');
    expect(m!.assunto).toBe('Recado da liderança: Ensaio geral sábado às 15h. Tragam as cifras impressas…');
    expect(m!.texto).toMatch(/^Oi, Ana!\n\nMarcos Lima deixou um recado no mural da Igreja Cen:/);
    expect(m!.texto).toContain('cheguem cedo.');
    expect(m!.texto).toContain('https://app.exemplo.com/recados');
    expect(m!.texto).toMatch(/\/v1\/avisos\/parar\?u=01a29aaf-544b-7744-9c42-90ec6fa8b7e1&t=/);
  });
});

describe.skipIf(!temBanco)('mural de recados', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  const push = new EnviadorPushMemoria();
  let banco: ReturnType<typeof criarBanco>['banco'];
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PATCH' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string;
  let musico: string;
  let outro: string;
  let igreja: string;
  let musicoId: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `rec-lider-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `rec-musico-${rodada}@exemplo.com`);
    outro = await logar(app, enviador, `rec-outro-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Mural ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    await pedir(musico, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/rec-musico-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/rec-lider-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome' });
    musicoId = (await pedir(musico, 'GET', '/eu')).json().usuario.id;
  });
  afterAll(async () => { await fechar?.(); });

  it('a liderança escreve, o fixado fica no topo, e o e-mail vai para os membros (menos quem escreveu)', async () => {
    enviador.mensagens = [];
    const a = await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: 'Ensaio sábado às 15h', avisarPorEmail: true });
    expect(a.statusCode).toBe(201);
    expect(a.json().autor.nome).toBeTruthy();
    await new Promise((r) => setTimeout(r, 50));
    expect(enviador.mensagens.map((m) => m.para)).toEqual([`rec-musico-${rodada}@exemplo.com`]);
    expect(push.enviados.map((e) => [e.endpoint.split('/').pop(), e.carga.corpo])).toEqual([[`rec-musico-${rodada}`, 'Ensaio sábado às 15h']]);
    expect(push.enviados[0]!.carga.titulo).toMatch(/^Recado de /);
    const b = (await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: 'Bem-vindos ao mural', fixado: true })).json();
    await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: 'Recado mais novo' });
    const lista = (await pedir(musico, 'GET', `/igrejas/${igreja}/recados`)).json().itens;
    expect(lista.map((r: { texto: string }) => r.texto)).toEqual(['Bem-vindos ao mural', 'Recado mais novo', 'Ensaio sábado às 15h']);
    expect((await pedir(lider, 'PATCH', `/igrejas/${igreja}/recados/${b.id}`, { fixado: false })).json()).toMatchObject({ fixado: false, agendadoPara: null });
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/recados/${a.json().id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/recados/${a.json().id}`)).statusCode).toBe(404);
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(hist).toContain('deixou um recado no mural (fixado)');
    expect(hist).toContain('apagou um recado do mural');
  });

  it('o músico só lê; outra conta não vê o mural', async () => {
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/recados`, { texto: 'Oi gente' })).statusCode).toBe(403);
    const [r] = (await pedir(musico, 'GET', `/igrejas/${igreja}/recados`)).json().itens;
    expect((await pedir(musico, 'PATCH', `/igrejas/${igreja}/recados/${r.id}`, { fixado: true })).statusCode).toBe(403);
    expect((await pedir(musico, 'DELETE', `/igrejas/${igreja}/recados/${r.id}`)).statusCode).toBe(403);
    expect((await pedir(outro, 'GET', `/igrejas/${igreja}/recados`)).statusCode).toBe(404);
  });

  it('o banco também barra o músico, mesmo sem passar pela API', async () => {
    await expect(comContexto(banco, { usuarioId: musicoId, igrejaId: igreja }, (tx) =>
      tx.insert(recados).values({ igrejaId: igreja, autorId: musicoId, texto: 'Direto no banco' }))).rejects.toThrow();
    const apagados = await comContexto(banco, { usuarioId: musicoId, igrejaId: igreja }, (tx) =>
      tx.delete(recados).returning({ id: recados.id }));
    expect(apagados).toEqual([]);
  });

  it('quem leu: cada um marca a própria leitura, a liderança vê quem leu e quem falta', async () => {
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Lido? ${rodada}` })).json();
    let meu = (await pedir(musico, 'GET', `/igrejas/${igreja}/recados`)).json().itens.find((i: { id: string }) => i.id === r.id);
    expect(meu.lido).toBe(false);
    expect(meu.leituras).toBeUndefined();
    let doLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/recados`)).json().itens.find((i: { id: string }) => i.id === r.id);
    expect(doLider.leituras).toEqual({ lidos: 0, total: 1 });
    const antes = (await pedir(lider, 'GET', `/igrejas/${igreja}/recados/${r.id}/leituras`)).json();
    expect(antes.leram).toEqual([]);
    expect(antes.faltam).toHaveLength(1);

    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/recados/lidos`, { ids: [r.id, randomUUID()] })).json()).toEqual({ marcados: 1 });
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/recados/lidos`, { ids: [r.id] })).json()).toEqual({ marcados: 0 });
    meu = (await pedir(musico, 'GET', `/igrejas/${igreja}/recados`)).json().itens.find((i: { id: string }) => i.id === r.id);
    expect(meu.lido).toBe(true);
    doLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/recados`)).json().itens.find((i: { id: string }) => i.id === r.id);
    expect(doLider.leituras).toEqual({ lidos: 1, total: 1 });
    const depois = (await pedir(lider, 'GET', `/igrejas/${igreja}/recados/${r.id}/leituras`)).json();
    expect(depois.leram).toHaveLength(1);
    expect(depois.faltam).toEqual([]);

    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/recados/${r.id}/leituras`)).statusCode).toBe(403);
    expect((await pedir(outro, 'POST', `/igrejas/${igreja}/recados/lidos`, { ids: [r.id] })).statusCode).toBe(404);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/recados/${randomUUID()}/leituras`)).statusCode).toBe(404);
  });

  it('o banco não deixa marcar a leitura de outra pessoa nem ver a dos outros sem ser liderança', async () => {
    const [r] = (await pedir(lider, 'GET', `/igrejas/${igreja}/recados`)).json().itens;
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id;
    await expect(comContexto(banco, { usuarioId: musicoId, igrejaId: igreja }, (tx) =>
      tx.insert(recadosLidos).values({ igrejaId: igreja, recadoId: r.id, usuarioId: liderId }))).rejects.toThrow();
    await pedir(lider, 'POST', `/igrejas/${igreja}/recados/lidos`, { ids: [r.id] });
    const vistas = await comContexto(banco, { usuarioId: musicoId, igrejaId: igreja }, (tx) => tx.select().from(recadosLidos));
    expect(vistas.every((v) => v.usuarioId === musicoId)).toBe(true);
  });

  it('lembrar quem não abriu: aviso no celular só para quem falta, uma vez a cada 12 horas', async () => {
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Lembrete ${rodada}` })).json();
    await new Promise((ok) => setTimeout(ok, 50));
    push.enviados = [];
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/recados/${r.id}/lembrar`)).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados/${r.id}/lembrar`)).json()).toEqual({ avisados: 1 });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.map((e) => [e.endpoint.split('/').pop(), e.carga.titulo])).toEqual([[`rec-musico-${rodada}`, '📌 Recado que você ainda não abriu']]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados/${r.id}/lembrar`)).statusCode).toBe(429);
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(hist).toContain('lembrou 1 pessoa de abrir um recado do mural');

    const outroRecado = (await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Já lido ${rodada}` })).json();
    await pedir(musico, 'POST', `/igrejas/${igreja}/recados/lidos`, { ids: [outroRecado.id] });
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados/${outroRecado.id}/lembrar`)).json()).toEqual({ avisados: 0 });
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados/${randomUUID()}/lembrar`)).statusCode).toBe(404);
  });

  it('reações no recado: cada um deixa e tira a sua, todo mundo da igreja vê quem reagiu', async () => {
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Reagir ${rodada}` })).json();
    const reagir = (t: string, emoji: string, id = r.id) => pedir(t, 'POST', `/igrejas/${igreja}/recados/${id}/reacao`, { emoji });
    expect((await reagir(musico, '🙏')).json()).toEqual({ recadoId: r.id, reacoes: [{ emoji: '🙏', total: 1, eu: true, nomes: [] }] });
    await reagir(lider, '🙏');
    await reagir(lider, '🔥');
    const doMusico = (await pedir(musico, 'GET', `/igrejas/${igreja}/recados`)).json().itens.find((i: { id: string }) => i.id === r.id);
    expect(doMusico.reacoes).toEqual([{ emoji: '🙏', total: 2, eu: true, nomes: [expect.any(String)] }, { emoji: '🔥', total: 1, eu: false, nomes: [expect.any(String)] }]);
    expect((await reagir(musico, '🙏')).json().reacoes[0]).toMatchObject({ total: 1, eu: false });
    expect((await reagir(musico, '💩')).statusCode).toBe(400);
    expect((await reagir(outro, '🙏')).statusCode).toBe(404);
    expect((await reagir(musico, '🙏', randomUUID())).statusCode).toBe(404);
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id;
    await expect(comContexto(banco, { usuarioId: musicoId, igrejaId: igreja }, (tx) =>
      tx.insert(recadosReacoes).values({ igrejaId: igreja, recadoId: r.id, usuarioId: liderId, emoji: '👍' }))).rejects.toThrow();
    const tirados = await comContexto(banco, { usuarioId: musicoId, igrejaId: igreja }, (tx) => tx.delete(recadosReacoes).returning());
    expect(tirados).toEqual([]);
  });

  it('recado agendado: só a liderança vê antes da hora; na hora, aparece e avisa no celular', async () => {
    const daqui = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: 'Longe demais', publicarEm: daqui(61 * 24 * 60) })).statusCode).toBe(422);
    const antes = push.enviados.length;
    const criado = await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Agendado ${rodada}`, publicarEm: daqui(120), avisarPorEmail: true });
    expect(criado.statusCode).toBe(201);
    const r = criado.json();
    expect(r.agendadoPara).toBeTruthy();
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.length).toBe(antes);
    const doLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/recados`)).json().itens.find((i: { id: string }) => i.id === r.id);
    expect(doLider.agendadoPara).toBe(r.agendadoPara);
    const ids = async () => ((await pedir(musico, 'GET', `/igrejas/${igreja}/recados`)).json().itens as { id: string }[]).map((i) => i.id);
    expect(await ids()).not.toContain(r.id);
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/recados/${r.id}/reacao`, { emoji: '🙏' })).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados/${r.id}/lembrar`)).statusCode).toBe(409);
    expect(await rodarRecadosAgendados(banco, { enviador, segredo: SEGREDO_TESTE, urlPublica: 'https://app.exemplo.com', push: criarPush(banco, { enviador: push, assunto: 'mailto:teste@exemplo.com' }) })).toBe(0);

    // Chega a hora (o dono do banco adianta o relógio do recado).
    const dono = new pg.Client({ connectionString: URL_DONO! });
    await dono.connect();
    await dono.query(`update recados set publicar_em = now() - interval '1 minute' where id = $1`, [r.id]);
    await dono.end();
    const emails = enviador.mensagens.length;
    expect(await rodarRecadosAgendados(banco, { enviador, segredo: SEGREDO_TESTE, urlPublica: 'https://app.exemplo.com', push: criarPush(banco, { enviador: push, assunto: 'mailto:teste@exemplo.com' }) })).toBe(1);
    await new Promise((ok) => setTimeout(ok, 100));
    expect(push.enviados.slice(antes).map((e) => [e.endpoint.split('/').pop(), e.carga.corpo])).toEqual([[`rec-musico-${rodada}`, `Agendado ${rodada}`]]);
    expect(enviador.mensagens.length).toBeGreaterThan(emails);
    expect(await ids()).toContain(r.id);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/recados`)).json().itens.find((i: { id: string }) => i.id === r.id).agendadoPara).toBeUndefined();
    expect(await rodarRecadosAgendados(banco, { enviador, segredo: SEGREDO_TESTE, urlPublica: 'https://app.exemplo.com' })).toBe(0);
  });

  it('mudar o recado: corrigir o texto, reagendar e publicar agora (só enquanto está agendado)', async () => {
    const daqui = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Reagendar ${rodada}`, publicarEm: daqui(180) })).json();
    const mudar = (t: string, corpo: object) => pedir(t, 'PATCH', `/igrejas/${igreja}/recados/${r.id}`, corpo);
    expect((await mudar(lider, {})).statusCode).toBe(400);
    expect((await mudar(musico, { texto: 'Hackeado' })).statusCode).toBe(403);
    expect((await mudar(lider, { texto: `Corrigido ${rodada}` })).json()).toMatchObject({ texto: `Corrigido ${rodada}`, agendadoPara: r.agendadoPara });
    expect((await mudar(lider, { publicarEm: daqui(0) })).statusCode).toBe(422);
    const outra = daqui(300);
    expect(new Date((await mudar(lider, { publicarEm: outra })).json().agendadoPara).getTime()).toBe(new Date(outra).getTime());
    const ids = async () => ((await pedir(musico, 'GET', `/igrejas/${igreja}/recados`)).json().itens as { id: string }[]).map((i) => i.id);
    expect(await ids()).not.toContain(r.id);
    const antes = push.enviados.length;
    expect((await mudar(lider, { publicarEm: null })).json()).toMatchObject({ agendadoPara: null });
    await new Promise((ok) => setTimeout(ok, 100));
    expect(push.enviados.slice(antes).map((e) => [e.endpoint.split('/').pop(), e.carga.corpo])).toEqual([[`rec-musico-${rodada}`, `Corrigido ${rodada}`]]);
    expect(await ids()).toContain(r.id);
    expect((await mudar(lider, { publicarEm: daqui(120) })).statusCode).toBe(409);
    expect(await rodarRecadosAgendados(banco, { enviador, segredo: SEGREDO_TESTE, urlPublica: 'https://app.exemplo.com' })).toBe(0);
    const frases = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(frases).toEqual(expect.arrayContaining(['corrigiu um recado do mural', 'mudou a hora de um recado agendado do mural', 'publicou agora um recado que estava agendado']));
  });

  it('procurar no mural e ver os recados mais antigos', async () => {
    const criados: { id: string; criadoEm: string }[] = [];
    for (const t of [`Busca antiga ${rodada} 100%`, `Busca do meio ${rodada}`, `Busca nova ${rodada}`]) {
      criados.push((await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: t })).json());
      await new Promise((ok) => setTimeout(ok, 15));
    }
    const listar = async (q: string) => ((await pedir(musico, 'GET', `/igrejas/${igreja}/recados?${q}`)).json().itens as { id: string; texto: string }[]);
    expect((await listar(`busca=${encodeURIComponent(`Busca do meio ${rodada}`)}`)).map((r) => r.id)).toEqual([criados[1]!.id]);
    expect((await listar(`busca=${encodeURIComponent(`${rodada} 100%`)}`)).map((r) => r.id)).toEqual([criados[0]!.id]);
    expect((await listar(`busca=${encodeURIComponent('%_')}`)).length).toBe(0);
    const antigos = await listar(`busca=${encodeURIComponent(`Busca`)}&antes=${encodeURIComponent(criados[2]!.criadoEm)}`);
    expect(antigos.map((r) => r.id).slice(0, 2)).toEqual([criados[1]!.id, criados[0]!.id]);
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/recados?antes=ontem`)).statusCode).toBe(400);
  });

  it('recado só para um ministério: só quem é dele (e a liderança) vê, recebe o aviso e conta nas leituras', async () => {
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: `Som ${rodada}` })).json().id;
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: 'Para ninguém', ministerioId: randomUUID() })).statusCode).toBe(422);
    const antes = push.enviados.length;
    const r = (await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Só do som ${rodada}`, ministerioId: min })).json();
    expect(r.ministerio).toEqual({ id: min, nome: `Som ${rodada}` });
    await new Promise((ok) => setTimeout(ok, 100));
    expect(push.enviados.slice(antes)).toHaveLength(0);
    const ve = async (t: string) => ((await pedir(t, 'GET', `/igrejas/${igreja}/recados`)).json().itens as { id: string }[]).some((i) => i.id === r.id);
    expect(await ve(musico)).toBe(false);
    expect(await ve(lider)).toBe(true);
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/recados/${r.id}/reacao`, { emoji: '🙏' })).statusCode).toBe(404);
    const daLider = ((await pedir(lider, 'GET', `/igrejas/${igreja}/recados`)).json().itens as { id: string; leituras: { total: number } }[]).find((i) => i.id === r.id)!;
    expect(daLider.leituras.total).toBe(0);
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [{ membroId: membros.find((m) => m.usuarioId === musicoId)!.id, instrumentos: ['voz'] }] });
    expect(await ve(musico)).toBe(true);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/recados/${r.id}/leituras`)).json().faltam.length).toBe(1);
    const doSom = (await pedir(musico, 'GET', `/igrejas/${igreja}/recados?ministerioId=${min}`)).json().itens as { id: string }[];
    expect(doSom.map((i) => i.id)).toEqual([r.id]);
  });
});
