import { randomUUID } from 'node:crypto';
import { juntarMensagens, juntarReacoes, juntarVotos, resultadoDaEnquete, votoAoTocar, mencionados, mencoesNaoLidas, quemReagiu, partesComArroba, partesDaBusca, temNovidade } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { eq, sql } from 'drizzle-orm';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { conversaEnquetes, conversaMensagens, conversaVotos } from '../src/db/esquema/index.js';
import { migrar } from '../src/db/migrar.js';
import { criarPush, EnviadorPushMemoria } from '../src/servicos/push.js';
import { enquetesPoucoVotadas, rodarLembretesDeEnquete } from '../src/servicos/conversa.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('regras da conversa', () => {
  it('junta os votos da enquete', () => {
    const e = juntarVotos(['Sábado', 'Domingo'], false, [
      { opcao: 0, usuarioId: 'a', nome: 'Ana' }, { opcao: 0, usuarioId: 'eu', nome: 'Eu' }, { opcao: 1, usuarioId: 'b', nome: 'Bia' },
    ], 'eu');
    expect(e).toEqual({ multipla: false, encerrada: false, encerraEm: null, podeEncerrar: false, votantes: 3, opcoes: [
      { texto: 'Sábado', total: 2, eu: true, nomes: ['Ana'] }, { texto: 'Domingo', total: 1, eu: false, nomes: ['Bia'] },
    ] });
    expect(votoAoTocar(e, 1)).toEqual([1]);
    expect(votoAoTocar(e, 0)).toEqual([]);
    expect(resultadoDaEnquete(e)).toBe('📊 Resultado: Sábado (2 votos).\nDomingo: 1');
    const empate = juntarVotos(['A', 'B', 'C'], false, [{ opcao: 0, usuarioId: 'a', nome: 'A' }, { opcao: 1, usuarioId: 'b', nome: 'B' }], 'eu');
    expect(resultadoDaEnquete(empate)).toBe('📊 Resultado: empate entre A e B (1 voto cada).\nC: 0');
    expect(resultadoDaEnquete(juntarVotos(['A', 'B'], false, [], 'eu'))).toBe('📊 A enquete fechou sem votos.');
    const m = { ...e, multipla: true };
    expect(votoAoTocar(m, 1)).toEqual([0, 1]);
    expect(votoAoTocar(m, 0)).toEqual([]);
  });

  it('sabe se há novidade', () => {
    expect(temNovidade(null, null)).toBe(false);
    expect(temNovidade({ criadoEm: '2026-12-22T10:00:00Z' }, null)).toBe(true);
    expect(temNovidade({ criadoEm: '2026-12-22T10:00:00Z' }, '2026-12-22T10:00:00Z')).toBe(false);
    expect(temNovidade({ criadoEm: '2026-12-22T10:00:01Z' }, '2026-12-22T10:00:00Z')).toBe(true);
  });
  it('destaca o termo buscado sem olhar acento', () => {
    expect(partesDaBusca('Ensáio às 19h, ensaio geral', 'ensaio')).toEqual([
      { texto: 'Ensáio', achou: true }, { texto: ' às 19h, ', achou: false }, { texto: 'ensaio', achou: true }, { texto: ' geral', achou: false }]);
    expect(partesDaBusca('nada', '  ')).toEqual([{ texto: 'nada', achou: false }]);
  });
  it('acha quem foi chamado por @nome', () => {
    const p = [{ id: '1', nome: 'Ana Souza' }, { id: '2', nome: 'Ânia Lima' }, { id: '3', nome: 'ana paula' }, { id: '4', nome: 'Bia' }];
    expect(mencionados('Oi @ana, tudo bem?', p).map((x) => x.id)).toEqual(['1', '3']);
    expect(mencionados('@ÂNIA e @bia', p).map((x) => x.id)).toEqual(['2', '4']);
    expect(mencionados('mande para ana@exemplo.com', p)).toEqual([]);
    expect(mencionados('@todos ensaio!', p)).toEqual([]);
    expect(mencionados('@todos ensaio!', p, { podeTodos: true })).toHaveLength(4);
    expect(partesComArroba('oi @Bia, e@x')).toEqual([{ texto: 'oi ', arroba: false }, { texto: '@Bia', arroba: true }, { texto: ', e@x', arroba: false }]);
  });
  it('junta reações na ordem fixa e diz quem reagiu', () => {
    const r = juntarReacoes([{ emoji: '🔥', usuarioId: 'a', nome: 'Ana' }, { emoji: '🙏', usuarioId: 'b', nome: 'Bia' }, { emoji: '🙏', usuarioId: 'eu', nome: 'Eu' }], 'eu');
    expect(r).toEqual([{ emoji: '🙏', total: 2, eu: true, nomes: ['Bia'] }, { emoji: '🔥', total: 1, eu: false, nomes: ['Ana'] }]);
    expect(quemReagiu(r[0]!)).toBe('Você e Bia');
    expect(quemReagiu({ emoji: '👍', total: 4, eu: false, nomes: ['A', 'B', 'C', 'D'] })).toBe('A, B e mais 2');
  });
  it('mostra só menções não lidas e recentes', () => {
    const agora = new Date('2026-12-23T12:00:00Z');
    const m = (id: string, criadoEm: string) => ({ ministerioId: id, mensagem: { criadoEm } });
    const itens = [m('a', '2026-12-23T10:00:00Z'), m('a', '2026-12-22T10:00:00Z'), m('b', '2026-12-10T10:00:00Z'), m('c', '2026-12-21T10:00:00Z')];
    expect(mencoesNaoLidas(itens, { a: '2026-12-22T12:00:00Z', c: null }, agora)).toEqual([itens[0], itens[3]]);
  });
  it('junta sem repetir e em ordem', () => {
    const a = { id: 'a', criadoEm: '1' }; const b = { id: 'b', criadoEm: '2' }; const c = { id: 'c', criadoEm: '3' };
    expect(juntarMensagens([a, b], [b, c]).map((m) => m.id)).toEqual(['a', 'b', 'c']);
    expect(juntarMensagens([c], [a]).map((m) => m.id)).toEqual(['a', 'c']);
  });
});

describe.skipIf(!temBanco)('conversa do ministério', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let caio: string; let fora: string;
  let igreja: string; let min: string; let outroMin: string;
  let banco: ReturnType<typeof criarBanco>['banco'];

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `cv-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, caio, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Conversa ${rodada}` })).json().id;
    await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` });
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite' })).json().id;
    outroMin = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Infantil' })).json().id;
    await app.inject({ method: 'PUT', url: `/v1/igrejas/${igreja}/ministerios/${min}/membros`, headers: { authorization: `Bearer ${lider}` },
      payload: { membros: [{ membroId: await membro(ana), instrumentos: ['violao'] }, { membroId: await membro(bia), instrumentos: ['voz'] }] } });
    await app.inject({ method: 'PUT', url: `/v1/igrejas/${igreja}/ministerios/${outroMin}/membros`, headers: { authorization: `Bearer ${lider}` },
      payload: { membros: [{ membroId: await membro(caio), instrumentos: ['voz'] }] } });
    await pedir(bia, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/cv-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
  });
  afterAll(async () => { await fechar?.(); });

  it('quem é do ministério manda e lê; a outra pessoa recebe push', async () => {
    const r = await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: '  Ensaio às 19h, levem a capo  ' });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ texto: 'Ensaio às 19h, levem a capo', minha: true, podeApagar: true, apagada: false });
    await new Promise((ok) => setTimeout(ok, 50));
    const aviso = push.enviados.find((e) => e.endpoint.endsWith(`cv-${rodada}`));
    expect(aviso?.carga.titulo).toBe('Banda da noite');
    expect(aviso?.carga.corpo).toMatch(/: Ensaio às 19h/);
    const lida = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json();
    expect(lida.itens).toHaveLength(1);
    expect(lida.itens[0]).toMatchObject({ minha: false, podeApagar: false });
  });

  it('não avisa de novo na mesma conversa logo em seguida', async () => {
    const antes = push.enviados.length;
    await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'E a afinação em Ré' });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.length).toBe(antes);
  });

  it('quem não é do ministério não vê nem escreve; liderança vê', async () => {
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).statusCode).toBe(404);
    expect((await pedir(caio, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'oi' })).statusCode).toBe(404);
    expect((await pedir(fora, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).statusCode).toBe(404);
    const vista = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json();
    expect(vista.itens.every((m: { podeApagar: boolean }) => m.podeApagar)).toBe(true);
  });

  it('lista só as conversas que posso abrir', async () => {
    const daBia = (await pedir(bia, 'GET', `/igrejas/${igreja}/conversas`)).json().itens;
    const nomes = daBia.map((c: { ministerio: string }) => c.ministerio);
    expect(nomes[0]).toBe('Banda da noite');
    expect(nomes).not.toContain('Infantil');
    expect(daBia[0].ultima.texto).toBe('E a afinação em Ré');
    const doLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/conversas`)).json().itens;
    expect(doLider.map((c: { ministerio: string }) => c.ministerio)).toEqual(expect.arrayContaining(['Banda da noite', 'Infantil']));
    expect(doLider[0].ministerio).toBe('Banda da noite');
  });

  it('busca as que chegaram depois e pagina', async () => {
    const todas = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens;
    const depois = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa?depois=${todas[0].id}`)).json();
    expect(depois.itens.map((m: { texto: string }) => m.texto)).toEqual(['E a afinação em Ré']);
    expect(depois.antes).toBeNull();
  });

  it('apaga: autora sim, outra pessoa não, liderança sim', async () => {
    const [primeira, segunda] = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens;
    expect((await pedir(bia, 'DELETE', `/igrejas/${igreja}/conversa/${primeira.id}`)).statusCode).toBe(404);
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${primeira.id}`)).statusCode).toBe(204);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/conversa/${segunda.id}`)).statusCode).toBe(204);
    const agora = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens;
    expect(agora.map((m: { texto: string | null; apagada: boolean }) => [m.texto, m.apagada])).toEqual([[null, true], [null, true]]);
  });

  it('aceita o resumo do encontro (até 2000 letras) e barra acima disso', async () => {
    const longo = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'a'.repeat(1800) }));
    expect(longo.statusCode).toBe(201);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'a'.repeat(2001) })).statusCode).toBe(400);
  });

  const mandar = async (t: string, texto: string) => (await pedir(t, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto })).json().id as string;
  const textos = async (t: string) => ((await pedir(t, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens as { texto: string | null }[]).map((m) => m.texto);

  it('denúncia chega à liderança com o texto da hora, sem dizer de quem veio', async () => {
    const id = await mandar(ana, 'Mensagem pesada');
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/conversa/${id}/denuncia`, {})).statusCode).toBe(404); // a própria
    expect((await pedir(caio, 'POST', `/igrejas/${igreja}/conversa/${id}/denuncia`, {})).statusCode).toBe(404); // não é do ministério
    const r = await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${id}/denuncia`, { motivo: 'Ofensa' });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toEqual({ temQuemVeja: true });
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${id}`)).statusCode).toBe(204);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/denuncias`)).statusCode).toBe(403);
    const lista = await pedir(lider, 'GET', `/igrejas/${igreja}/denuncias`);
    expect(lista.json().itens).toEqual([expect.objectContaining({ mensagemId: id, texto: 'Mensagem pesada', apagada: true, motivos: ['Ofensa'], quantas: 1 })]);
    const daBia = (await pedir(bia, 'GET', '/eu')).json().usuario;
    expect(lista.body).not.toContain(daBia.id);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/denuncias/${id}/resolver`, { apagar: false })).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/denuncias`)).json().itens).toEqual([]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/denuncias/${id}/resolver`, { apagar: false })).statusCode).toBe(404);
  });

  it('resolver apagando some com a mensagem', async () => {
    const id = await mandar(ana, 'Vai sair');
    await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${id}/denuncia`, {});
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/denuncias/${id}/resolver`, { apagar: true })).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/denuncias/${id}/resolver`, { apagar: true })).statusCode).toBe(204);
    expect(await textos(bia)).not.toContain('Vai sair');
  });

  it('quem escreveu não vê nem resolve a denúncia contra si, mesmo na liderança', async () => {
    const id = await mandar(lider, 'Do líder');
    const r = await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${id}/denuncia`, { motivo: 'x' });
    expect(r.json()).toEqual({ temQuemVeja: false });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/denuncias`)).json().itens).toEqual([]);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/denuncias/${id}/resolver`, { apagar: false })).statusCode).toBe(404);
  });

  it('silenciar esconde as mensagens e os avisos só para quem silenciou', async () => {
    const daAna = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    const daBia = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    expect((await pedir(bia, 'PUT', `/igrejas/${igreja}/silenciados/${daBia}`)).statusCode).toBe(404);
    expect((await pedir(bia, 'PUT', `/igrejas/${igreja}/silenciados/${randomUUID()}`)).statusCode).toBe(404);
    expect((await pedir(bia, 'PUT', `/igrejas/${igreja}/silenciados/${daAna}`)).statusCode).toBe(204);
    // Conversa parada há mais de dois minutos: o aviso sairia.
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    await dono.query(`update conversa_mensagens set criado_em = now() - interval '1 hour' where ministerio_id = $1`, [min]);
    await dono.end();
    const avisos = push.enviados.length;
    await mandar(ana, 'Bia não ouve');
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.length).toBe(avisos);
    const pagina = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json();
    expect(pagina.itens.some((m: { autor: { id: string } | null }) => m.autor?.id === daAna)).toBe(false);
    expect(pagina.silenciados).toEqual([expect.objectContaining({ id: daAna })]);
    expect(await textos(lider)).toContain('Bia não ouve');
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().silenciados).toEqual([]);
    expect((await pedir(bia, 'DELETE', `/igrejas/${igreja}/silenciados/${daAna}`)).statusCode).toBe(204);
    expect(await textos(bia)).toContain('Bia não ouve');
  });

  it('quem desliga o aviso da conversa continua lendo, mas não recebe push dela', async () => {
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const quieto = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: `Madrugada ${rodada}` })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${quieto}/membros`, {
      membros: [{ membroId: await membro(ana), instrumentos: ['violao'] }, { membroId: await membro(bia), instrumentos: ['voz'] }] });
    const url = `/igrejas/${igreja}/ministerios/${quieto}/conversa`;
    expect((await pedir(bia, 'GET', url)).json().avisoNoCelular).toBe(true);
    expect((await pedir(lider, 'GET', url)).json().avisoNoCelular).toBeNull(); // liderança lê, mas não é do ministério
    expect((await pedir(lider, 'PUT', `${url}/aviso`, { ligado: false })).statusCode).toBe(404);
    expect((await pedir(bia, 'PUT', `${url}/aviso`, { ligado: false })).json()).toEqual({ ligado: false, voltaEm: null });
    expect((await pedir(bia, 'GET', url)).json().avisoNoCelular).toBe(false);
    const antes = push.enviados.length;
    await pedir(ana, 'POST', url, { texto: 'Alguém tem cabo P10 sobrando?' });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.length).toBe(antes);
    expect((await pedir(bia, 'GET', url)).json().itens.map((m: { texto: string }) => m.texto)).toEqual(['Alguém tem cabo P10 sobrando?']);
    // A liderança mexer na lista do ministério não religa o aviso nem muda o "desde" de quem continua.
    const desde = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens.find((m: { id: string }) => m.id === quieto)
      .membros.map((p: { desde: string }) => p.desde);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${quieto}/membros`, {
      membros: [{ membroId: await membro(ana), instrumentos: ['violao', 'voz'] }, { membroId: await membro(bia), instrumentos: ['voz'] }] })).statusCode).toBe(200);
    expect((await pedir(bia, 'GET', url)).json().avisoNoCelular).toBe(false);
    const depois = (await pedir(lider, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens.find((m: { id: string }) => m.id === quieto);
    expect(depois.membros.map((p: { desde: string }) => p.desde)).toEqual(desde);
    expect(depois.membros.find((p: { instrumentos: string[] }) => p.instrumentos.length === 2)).toBeTruthy();
    expect((await pedir(bia, 'PUT', `${url}/aviso`, { ligado: true })).json()).toEqual({ ligado: true, voltaEm: null });

    // Desligar só por um tempo: volta sozinho.
    const porUmaHora = (await pedir(bia, 'PUT', `${url}/aviso`, { ligado: false, horas: 1 })).json();
    expect(porUmaHora.ligado).toBe(false);
    expect(new Date(porUmaHora.voltaEm).getTime()).toBeGreaterThan(Date.now() + 59 * 60_000);
    expect((await pedir(bia, 'GET', url)).json()).toMatchObject({ avisoNoCelular: false, avisoVoltaEm: porUmaHora.voltaEm });
    expect((await pedir(bia, 'PUT', `${url}/aviso`, { ligado: false, horas: 200 })).statusCode).toBe(400);
    const dono = new pg.Client({ connectionString: URL_DONO! });
    await dono.connect();
    await dono.query(`update ministerio_membros set conversa_muda_ate = now() - interval '1 minute' where ministerio_id = $1`, [quieto]);
    await dono.end();
    expect((await pedir(bia, 'GET', url)).json()).toMatchObject({ avisoNoCelular: true, avisoVoltaEm: null });
  });

  it('a liderança fixa uma mensagem no topo, e ela sai quando é apagada', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    const id = (await pedir(ana, 'POST', url, { texto: 'Ensaio sábado 15h, tragam as cifras' })).json().id as string;
    expect((await pedir(ana, 'PUT', `${url}/fixada`, { mensagemId: id })).statusCode).toBe(403);
    const r = await pedir(lider, 'PUT', `${url}/fixada`, { mensagemId: id });
    expect(r.statusCode).toBe(200);
    expect(r.json().fixada).toMatchObject({ id, texto: 'Ensaio sábado 15h, tragam as cifras' });
    expect((await pedir(bia, 'GET', url)).json().fixada?.id).toBe(id);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${outroMin}/conversa/fixada`, { mensagemId: id })).statusCode).toBe(404);
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json();
    expect(JSON.stringify(hist)).toMatch(/fixou/i);
    expect((await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${id}`)).statusCode).toBe(204);
    expect((await pedir(bia, 'GET', url)).json().fixada).toBeNull();
    expect((await pedir(lider, 'PUT', `${url}/fixada`, { mensagemId: id })).statusCode).toBe(404);
    expect((await pedir(lider, 'PUT', `${url}/fixada`, { mensagemId: null })).json()).toEqual({ fixada: null });
  });

  it('busca nas mensagens sem diferenciar acento e sem as apagadas', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    const a = (await pedir(ana, 'POST', url, { texto: 'Alguém leva o CAPOTRASTE no Ensaio?' })).json().id as string;
    const b = (await pedir(bia, 'POST', url, { texto: 'ensáio confirmado, 100% certo' })).json().id as string;
    const c = (await pedir(ana, 'POST', url, { texto: 'ensaio apagado' })).json().id as string;
    await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${c}`);
    const r = await pedir(bia, 'GET', `${url}/busca?q=${encodeURIComponent('ensaio')}`);
    expect(r.statusCode).toBe(200);
    const ids = r.json().itens.map((m: { id: string }) => m.id);
    expect(ids.slice(0, 2)).toEqual([b, a]);
    expect(ids).not.toContain(c);
    expect((await pedir(bia, 'GET', `${url}/busca?q=${encodeURIComponent('0%')}`)).json().itens.map((m: { id: string }) => m.id)).toEqual([b]);
    expect((await pedir(bia, 'GET', `${url}/busca?q=${encodeURIComponent('_%')}`)).json().itens).toEqual([]);
    expect((await pedir(bia, 'GET', `${url}/busca?q=e`)).statusCode).toBe(400);
    expect((await pedir(caio, 'GET', `${url}/busca?q=ensaio`)).statusCode).toBe(404);
  });

  it('@nome avisa a pessoa mesmo com o aviso da conversa desligado, e aparece nas menções dela', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    await pedir(bia, 'PUT', '/eu/nome', { nome: 'Bia Rocha' });
    await pedir(ana, 'PUT', '/eu/nome', { nome: 'Ana Lima' });
    await pedir(bia, 'PUT', `${url}/aviso`, { ligado: false });
    const antes = push.enviados.length;
    const id = (await pedir(ana, 'POST', url, { texto: '@Bia você leva o teclado?' })).json().id as string;
    await new Promise((ok) => setTimeout(ok, 50));
    const novos = push.enviados.slice(antes);
    expect(novos.some((e) => JSON.stringify(e).includes('Ana chamou você no Banda da noite'))).toBe(true);
    const m = (await pedir(bia, 'GET', `/igrejas/${igreja}/eu/mencoes`)).json().itens;
    expect(m[0]).toMatchObject({ ministerioId: min, ministerio: 'Banda da noite', mensagem: { id } });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/mencoes`)).json().itens.map((x: { mensagem: { id: string } }) => x.mensagem.id)).not.toContain(id);
    // @todos só vale vindo da liderança.
    const t1 = (await pedir(bia, 'POST', url, { texto: '@todos alguém?' })).json().id as string;
    const t2 = (await pedir(lider, 'POST', url, { texto: '@todos ensaio mudou' })).json().id as string;
    const daAna = (await pedir(ana, 'GET', `/igrejas/${igreja}/eu/mencoes`)).json().itens.map((x: { mensagem: { id: string } }) => x.mensagem.id);
    expect(daAna).toContain(t2);
    expect(daAna).not.toContain(t1);
    // Quem não lê a conversa não aparece.
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/eu/mencoes`)).json().itens).toEqual([]);
    await pedir(bia, 'PUT', `${url}/aviso`, { ligado: true });
  });

  it('reage numa mensagem: tocar de novo tira, quem é de fora não reage, apagada não aceita', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    const m = (await pedir(ana, 'POST', url, { texto: 'Ensaio confirmado!' })).json();
    const antes = push.enviados.length;
    const r1 = await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '🙏' });
    expect(r1.statusCode).toBe(200);
    expect(r1.json().reacoes).toEqual([{ emoji: '🙏', total: 1, eu: true, nomes: [] }]);
    await pedir(lider, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '🙏' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '🔥' });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.length).toBe(antes);
    const daAna = (await pedir(ana, 'GET', url)).json().itens.find((x: { id: string }) => x.id === m.id);
    expect(daAna.reacoes.map((x: { emoji: string; total: number; eu: boolean }) => [x.emoji, x.total, x.eu])).toEqual([['🙏', 2, false], ['🔥', 1, false]]);
    // Tocar de novo tira.
    const r2 = (await pedir(lider, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '🔥' })).json();
    expect(r2.reacoes.map((x: { emoji: string }) => x.emoji)).toEqual(['🙏']);
    // Emoji fora da lista, quem não lê a conversa, mensagem que não existe.
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '💩' })).statusCode).toBe(400);
    expect((await pedir(caio, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '🙏' })).statusCode).toBe(404);
    expect((await pedir(fora, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '🙏' })).statusCode).toBe(404);
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${randomUUID()}/reacao`, { emoji: '🙏' })).statusCode).toBe(404);
    // Apagada: some as reações e não aceita mais.
    await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${m.id}`);
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${m.id}/reacao`, { emoji: '❤️' })).statusCode).toBe(404);
    const apagada = (await pedir(bia, 'GET', url)).json().itens.find((x: { id: string }) => x.id === m.id);
    expect(apagada.reacoes).toBeUndefined();
  });

  it('responde a uma mensagem: mostra o trecho, avisa quem escreveu e esconde o trecho se a original some', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    await pedir(bia, 'PUT', `${url}/aviso`, { ligado: false });
    const orig = (await pedir(bia, 'POST', url, { texto: 'Quem leva o teclado sábado?\nPreciso saber hoje' })).json();
    const antes = push.enviados.length;
    const r = await pedir(ana, 'POST', url, { texto: 'Eu levo!', respostaA: orig.id });
    expect(r.statusCode).toBe(201);
    expect(r.json().respostaA).toEqual({ id: orig.id, autor: expect.any(String), texto: 'Quem leva o teclado sábado? Preciso saber hoje' });
    await new Promise((ok) => setTimeout(ok, 50));
    const aviso = push.enviados.slice(antes).find((e) => e.endpoint.endsWith(`cv-${rodada}`));
    expect(aviso?.carga.titulo).toMatch(/respondeu você no Banda da noite/);
    const daBia = (await pedir(bia, 'GET', `/igrejas/${igreja}/eu/mencoes`)).json().itens;
    expect(daBia[0]).toMatchObject({ tipo: 'resposta', mensagem: { id: r.json().id } });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/mencoes`)).json().itens.some((x: { mensagem: { id: string } }) => x.mensagem.id === r.json().id)).toBe(false);
    // Original de outro ministério ou inexistente: 404.
    const deOutro = (await pedir(caio, 'POST', `/igrejas/${igreja}/ministerios/${outroMin}/conversa`, { texto: 'Infantil' })).json();
    expect((await pedir(ana, 'POST', url, { texto: 'x', respostaA: deOutro.id })).statusCode).toBe(404);
    expect((await pedir(ana, 'POST', url, { texto: 'x', respostaA: randomUUID() })).statusCode).toBe(404);
    // Silenciar a autora da original esconde o trecho para quem silenciou.
    const idBia = orig.autor.id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/silenciados/${idBia}`);
    const doLider = (await pedir(lider, 'GET', url)).json().itens.find((m: { id: string }) => m.id === r.json().id);
    expect(doLider.respostaA).toEqual({ id: orig.id, autor: null, texto: null });
    await pedir(lider, 'DELETE', `/igrejas/${igreja}/silenciados/${idBia}`);
    // Original apagada: o trecho some para todo mundo, e não dá para responder a ela.
    await pedir(bia, 'DELETE', `/igrejas/${igreja}/conversa/${orig.id}`);
    const lida = (await pedir(ana, 'GET', url)).json().itens.find((m: { id: string }) => m.id === r.json().id);
    expect(lida.respostaA).toEqual({ id: orig.id, autor: null, texto: null });
    expect((await pedir(ana, 'POST', url, { texto: 'x', respostaA: orig.id })).statusCode).toBe(404);
    await pedir(bia, 'PUT', `${url}/aviso`, { ligado: true });
  });

  it('@escala da liderança chama quem está escalado no próximo encontro do ministério', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 2 * 86_400_000).toISOString(), ministerioId: min })).json().id;
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idBia = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membros.find((m) => m.usuarioId === idBia)!.id, funcao: 'Voz' });
    await pedir(bia, 'PUT', `${url}/aviso`, { ligado: false });
    // Da Ana (não é liderança), @escala não chama ninguém.
    let antes = push.enviados.length;
    await pedir(ana, 'POST', url, { texto: '@escala alguém tem a cifra?' });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.slice(antes).some((e) => e.endpoint.endsWith(`cv-${rodada}`))).toBe(false);
    antes = push.enviados.length;
    await pedir(lider, 'POST', url, { texto: '@escala cheguem 18h para passar o som' });
    await new Promise((ok) => setTimeout(ok, 50));
    const aviso = push.enviados.slice(antes).find((e) => e.endpoint.endsWith(`cv-${rodada}`));
    expect(aviso?.carga.titulo).toMatch(/chamou você no Banda da noite/);
    const daBia = (await pedir(bia, 'GET', `/igrejas/${igreja}/eu/mencoes`)).json().itens.map((x: { mensagem: { texto: string } }) => x.mensagem.texto);
    expect(daBia).toContain('@escala cheguem 18h para passar o som');
    expect(daBia).not.toContain('@escala alguém tem a cifra?');
    await pedir(bia, 'PUT', `${url}/aviso`, { ligado: true });
  });

  it('quem escreveu corrige a mensagem por até 1 hora; ninguém mais muda o texto, nem pelo banco', async () => {
    const m = (await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${min}/conversa`, { texto: 'Ensaio às 18h' })).json();
    expect(m.podeEditar).toBe(true);
    expect(m.editadaEm).toBeUndefined();
    await new Promise((ok) => setTimeout(ok, 50));
    const antes = push.enviados.length;
    const r = await pedir(ana, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}`, { texto: ' Ensaio às 19h ' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ id: m.id, texto: 'Ensaio às 19h', minha: true });
    expect(r.json().editadaEm).toBeTruthy();
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.length).toBe(antes);
    const daBia = (await pedir(bia, 'GET', `/igrejas/${igreja}/ministerios/${min}/conversa`)).json().itens.find((i: { id: string }) => i.id === m.id);
    expect(daBia.texto).toBe('Ensaio às 19h');
    expect(daBia.editadaEm).toBeTruthy();
    expect(daBia.podeEditar).toBeUndefined();

    expect((await pedir(bia, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}`, { texto: 'Não sou eu' })).statusCode).toBe(404);
    expect((await pedir(lider, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}`, { texto: 'Nem a liderança' })).statusCode).toBe(403);
    expect((await pedir(caio, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}`, { texto: 'Outro ministério' })).statusCode).toBe(404);

    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id;
    await expect(comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) =>
      tx.update(conversaMensagens).set({ texto: 'Pelo banco' }).where(eq(conversaMensagens.id, m.id)))).rejects.toThrow();

    await comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => tx.execute(sql`UPDATE conversa_mensagens SET criado_em = now() - interval '2 hours' WHERE id = ${m.id}`));
    expect((await pedir(ana, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}`, { texto: 'Tarde demais' })).statusCode).toBe(422);
    await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${m.id}`);
    expect((await pedir(ana, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}`, { texto: 'Apagada' })).statusCode).toBe(404);
  });

  it('enquete com prazo: fecha sozinha na hora marcada; reabrir tira o prazo', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    expect((await pedir(ana, 'POST', url, { texto: 'Prazo demais', enquete: { opcoes: ['A', 'B'], prazoHoras: 721 } })).statusCode).toBe(400);
    const m = (await pedir(ana, 'POST', url, { texto: 'Quem vem no ensaio?', enquete: { opcoes: ['Vou', 'Não vou'], prazoHoras: 24 } })).json();
    const prazo = new Date(m.enquete.encerraEm).getTime() - Date.now();
    expect(prazo).toBeGreaterThan(23.9 * 3_600_000);
    expect(prazo).toBeLessThanOrEqual(24 * 3_600_000);
    const primeiraDoLider = (await pedir(lider, 'GET', `/igrejas/${igreja}/eu/enquetes`)).json().itens[0];
    expect(primeiraDoLider).toMatchObject({ mensagemId: m.id, encerraEm: m.enquete.encerraEm });
    const voto = (t: string, opcoes: number[]) => pedir(t, 'POST', `/igrejas/${igreja}/conversa/${m.id}/voto`, { opcoes });
    expect((await voto(bia, [0])).statusCode).toBe(200);
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    await dono.query(`update conversa_enquetes set encerra_em = now() - interval '1 minute' where mensagem_id = $1`, [m.id]);
    await dono.end();
    expect((await voto(lider, [1])).statusCode).toBe(409);
    expect((await voto(bia, [])).statusCode).toBe(409);
    const biaId = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    const tirados = await comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.delete(conversaVotos).where(eq(conversaVotos.mensagemId, m.id)).returning());
    expect(tirados).toHaveLength(0);
    const fechada = ((await pedir(ana, 'GET', `${url}/enquetes`)).json().itens as { id: string; enquete: { encerrada: boolean; encerraEm: string | null } }[]).find((i) => i.id === m.id)!;
    expect(fechada.enquete).toMatchObject({ encerrada: true, encerraEm: null });
    const esperando = ((await pedir(lider, 'GET', `/igrejas/${igreja}/eu/enquetes`)).json().itens as { mensagemId: string }[]).map((i) => i.mensagemId);
    expect(esperando).not.toContain(m.id);
    const fechadas = (await pedir(ana, 'GET', `/igrejas/${igreja}/eu/enquetes-fechadas`)).json().itens as { mensagemId: string; resultado: string; votantes: number }[];
    expect(fechadas.find((f) => f.mensagemId === m.id)).toMatchObject({ votantes: 1, resultado: expect.stringContaining('Vou') });
    expect(((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/enquetes-fechadas`)).json().itens as { mensagemId: string }[]).some((f) => f.mensagemId === m.id)).toBe(false);
    const reaberta = (await pedir(ana, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}/enquete`, { encerrada: false })).json();
    expect(reaberta).toMatchObject({ encerrada: false, encerraEm: null });
    expect((await voto(lider, [1])).statusCode).toBe(200);
    const enq = (t: string, corpo: object) => pedir(t, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}/enquete`, corpo);
    expect((await enq(ana, { encerrada: true, prazoHoras: 2 })).statusCode).toBe(400);
    expect((await enq(bia, { encerrada: false, prazoHoras: 2 })).statusCode).toBe(403);
    const comPrazo = (await enq(ana, { encerrada: false, prazoHoras: 2 })).json();
    expect(new Date(comPrazo.encerraEm).getTime() - Date.now()).toBeGreaterThan(1.9 * 3_600_000);
    expect(comPrazo.encerrada).toBe(false);
    expect((await enq(lider, { encerrada: false, prazoHoras: null })).json()).toMatchObject({ encerrada: false, encerraEm: null });
    await enq(ana, { encerrada: true });
    const reabertaComPrazo = (await enq(ana, { encerrada: false, prazoHoras: 48 })).json();
    expect(reabertaComPrazo.encerrada).toBe(false);
    expect(new Date(reabertaComPrazo.encerraEm).getTime() - Date.now()).toBeGreaterThan(47.9 * 3_600_000);
  });

  it('enquete: quem é da conversa vota, troca e tira o voto; uma resposta só quando não é múltipla', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    expect((await pedir(ana, 'POST', url, { texto: 'Ensaio extra?', enquete: { opcoes: ['Sábado'] } })).statusCode).toBe(400);
    const m = (await pedir(ana, 'POST', url, { texto: 'Ensaio extra: qual dia?', enquete: { opcoes: [' Sábado ', 'Domingo', 'Não posso'] } })).json();
    expect(m.enquete).toEqual({ multipla: false, encerrada: false, encerraEm: null, podeEncerrar: true, votantes: 0, opcoes: [
      { texto: 'Sábado', total: 0, eu: false, nomes: [] }, { texto: 'Domingo', total: 0, eu: false, nomes: [] }, { texto: 'Não posso', total: 0, eu: false, nomes: [] },
    ] });
    const voto = (t: string, opcoes: number[]) => pedir(t, 'POST', `/igrejas/${igreja}/conversa/${m.id}/voto`, { opcoes });
    const esperando = async (t: string) => ((await pedir(t, 'GET', `/igrejas/${igreja}/eu/enquetes`)).json().itens as { mensagemId: string }[]).map((i) => i.mensagemId);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/enquetes`)).json().itens[0]).toMatchObject({ mensagemId: m.id, ministerio: 'Banda da noite', pergunta: 'Ensaio extra: qual dia?', votantes: 0, encerraEm: null });
    expect(await esperando(ana)).not.toContain(m.id);
    expect(await esperando(caio)).not.toContain(m.id);
    expect((await voto(bia, [0])).json().opcoes[0]).toMatchObject({ total: 1, eu: true });
    expect(await esperando(bia)).not.toContain(m.id);
    expect((await voto(bia, [0, 1])).statusCode).toBe(422);
    expect((await voto(bia, [3])).statusCode).toBe(422);
    expect((await voto(bia, [1])).json().opcoes.map((o: { total: number }) => o.total)).toEqual([0, 1, 0]);
    await voto(lider, [1]);
    const daAna = (await pedir(ana, 'GET', url)).json().itens.find((i: { id: string }) => i.id === m.id);
    expect(daAna.enquete.votantes).toBe(2);
    expect(daAna.enquete.opcoes[1].nomes).toHaveLength(2);
    expect((await voto(bia, [])).json().votantes).toBe(1);
    expect((await voto(caio, [0])).statusCode).toBe(404);
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/conversa/${randomUUID()}/voto`, { opcoes: [0] })).statusCode).toBe(404);

    const multi = (await pedir(ana, 'POST', url, { texto: 'O que levar?', enquete: { opcoes: ['Capo', 'Afinador'], multipla: true } })).json();
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${multi.id}/voto`, { opcoes: [0, 1] })).json().votantes).toBe(1);

    const biaId = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    await expect(comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.insert(conversaVotos).values({ igrejaId: igreja, mensagemId: m.id, usuarioId: anaId, opcao: 0 }))).rejects.toThrow();
    await expect(comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.insert(conversaVotos).values({ igrejaId: igreja, mensagemId: m.id, usuarioId: biaId, opcao: 4 }))).rejects.toThrow();

    // Lembrar quem não votou: só quem fez a enquete ou a liderança, 1 vez a cada 12 h.
    const lembrar = (t: string, id = m.id) => pedir(t, 'POST', `/igrejas/${igreja}/conversa/${id}/enquete/lembrar`);
    expect((await lembrar(bia)).statusCode).toBe(403);
    expect((await lembrar(caio)).statusCode).toBe(404);
    const antesPush = push.enviados.length;
    expect((await lembrar(ana)).json()).toEqual({ avisados: 1 });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.slice(antesPush).some((x) => x.carga.titulo === '📊 Falta o seu voto no Banda da noite' && x.carga.url?.endsWith('&enquetes=1'))).toBe(true);
    expect((await lembrar(ana)).statusCode).toBe(429);
    const faltam = (t: string) => pedir(t, 'GET', `/igrejas/${igreja}/conversa/${m.id}/enquete/faltam`);
    expect((await faltam(bia)).statusCode).toBe(403);
    expect((await faltam(caio)).statusCode).toBe(404);
    const quem = (await faltam(ana)).json();
    expect(quem.faltam).toHaveLength(1);
    expect(quem.lembradoEm).not.toBeNull();
    expect((await faltam(lider)).statusCode).toBe(200);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.some((i: { frase: string }) => /de votar numa enquete do Banda da noite/.test(i.frase))).toBe(true);

    // Encerrar: quem fez a enquete ou a liderança; encerrada, ninguém vota nem tira o voto.
    const encerrar = (t: string, encerrada: boolean, id = m.id) => pedir(t, 'PATCH', `/igrejas/${igreja}/conversa/${id}/enquete`, { encerrada });
    expect(daAna.enquete.podeEncerrar).toBe(true);
    expect((await pedir(bia, 'GET', url)).json().itens.find((i: { id: string }) => i.id === m.id).enquete.podeEncerrar).toBe(false);
    expect((await encerrar(bia, true)).statusCode).toBe(403);
    expect((await encerrar(caio, true)).statusCode).toBe(404);
    const fechada = (await encerrar(ana, true)).json();
    expect(fechada).toMatchObject({ encerrada: true, votantes: 1 });
    expect((await voto(bia, [0])).statusCode).toBe(409);
    expect((await voto(lider, [])).statusCode).toBe(409);
    const enquetes = (await pedir(bia, 'GET', `${url}/enquetes`)).json().itens as { id: string; enquete: { encerrada: boolean } }[];
    expect(enquetes.find((i) => i.id === m.id)?.enquete.encerrada).toBe(true);
    expect(enquetes.every((i) => i.enquete)).toBe(true);
    expect(enquetes.findIndex((i) => i.enquete.encerrada)).toBe(enquetes.filter((i) => !i.enquete.encerrada).length);
    expect((await pedir(caio, 'GET', `${url}/enquetes`)).statusCode).toBe(404);
    await expect(comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.insert(conversaVotos).values({ igrejaId: igreja, mensagemId: m.id, usuarioId: biaId, opcao: 0 }))).rejects.toThrow();
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id;
    const tirados = await comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) =>
      tx.delete(conversaVotos).where(eq(conversaVotos.mensagemId, m.id)).returning());
    expect(tirados).toHaveLength(0);
    const naoMudou = await comContexto(banco, { usuarioId: biaId, igrejaId: igreja }, (tx) =>
      tx.update(conversaEnquetes).set({ encerradaEm: null }).where(eq(conversaEnquetes.mensagemId, m.id)).returning());
    expect(naoMudou).toHaveLength(0);
    expect(await esperando(lider)).not.toContain(m.id);
    expect((await encerrar(lider, false)).json().encerrada).toBe(false);
    expect((await voto(bia, [0])).statusCode).toBe(200);
    expect((await encerrar(lider, true, multi.id)).json().encerrada).toBe(true);
    expect((await lembrar(lider, multi.id)).statusCode).toBe(409);

    await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${m.id}`);
    expect((await voto(bia, [0])).statusCode).toBe(404);
    expect((await encerrar(ana, true)).statusCode).toBe(404);
  });
  it('resumo da liderança: enquetes abertas há dias com menos da metade do ministério votando', async () => {
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const trio = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Trio' })).json().id;
    await app.inject({ method: 'PUT', url: `/v1/igrejas/${igreja}/ministerios/${trio}/membros`, headers: { authorization: `Bearer ${lider}` },
      payload: { membros: await Promise.all([ana, bia, caio].map(async (t) => ({ membroId: await membro(t), instrumentos: ['voz'] }))) } });
    const m = (await pedir(ana, 'POST', `/igrejas/${igreja}/ministerios/${trio}/conversa`, { texto: `Trio ${rodada}: ensaio sábado?`, enquete: { opcoes: ['Sim', 'Não'] } })).json();
    const liderId = (await pedir(lider, 'GET', '/eu')).json().usuario.id;
    const ver = (dias: number) => comContexto(banco, { usuarioId: liderId, igrejaId: igreja }, (tx) => enquetesPoucoVotadas(tx, new Date(Date.now() + dias * 86_400_000)));
    expect((await ver(0)).some((f) => f.includes(`Trio ${rodada}`))).toBe(false);
    expect(await ver(3)).toContain(`"Trio ${rodada}: ensaio sábado?" no Trio: 0 de 3 votaram.`);
    await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${m.id}/voto`, { opcoes: [0] });
    expect(await ver(3)).toContain(`"Trio ${rodada}: ensaio sábado?" no Trio: 1 de 3 votou.`);
    await pedir(caio, 'POST', `/igrejas/${igreja}/conversa/${m.id}/voto`, { opcoes: [1] });
    expect((await ver(3)).some((f) => f.includes(`Trio ${rodada}`))).toBe(false);
  });
  it('enquete com prazo lembra sozinha quem não votou, uma vez, perto de fechar; mudar o prazo lembra de novo', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    const m = (await pedir(ana, 'POST', url, { texto: `Lembrete auto ${rodada}`, enquete: { opcoes: ['Sim', 'Não'], prazoHoras: 48 } })).json();
    const servico = criarPush(banco, { enviador: push, assunto: 'mailto:teste@exemplo.com' });
    const rodar = async () => {
      const antes = push.enviados.length;
      await rodarLembretesDeEnquete(banco, { push: servico, limite: 500 });
      await new Promise((ok) => setTimeout(ok, 50));
      return push.enviados.slice(antes).filter((x) => x.carga.etiqueta === `enquete-${m.id}`);
    };
    expect(await rodar()).toHaveLength(0);
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const perto = async () => {
      await dono.query(`update conversa_enquetes set encerra_em = now() + interval '5 hours' where mensagem_id = $1`, [m.id]);
      await dono.query(`update conversa_mensagens set criado_em = now() - interval '7 hours' where id = $1`, [m.id]);
    };
    await perto();
    const lembrado = async () => (await pedir(ana, 'GET', `/igrejas/${igreja}/conversa/${m.id}/enquete/faltam`)).json().lembradoEm;
    expect(await lembrado()).toBeNull();
    const avisos = await rodar();
    expect(await lembrado()).not.toBeNull();
    expect(avisos.map((x) => x.endpoint.split('/').pop())).toEqual([`cv-${rodada}`]);
    expect(avisos[0]!.carga).toMatchObject({ titulo: '⏳ A enquete do Banda da noite fecha logo', corpo: `Lembrete auto ${rodada}`, url: expect.stringContaining('&enquetes=1') });
    expect(await rodar()).toHaveLength(0);
    expect((await pedir(ana, 'PATCH', `/igrejas/${igreja}/conversa/${m.id}/enquete`, { encerrada: false, prazoHoras: 24 })).statusCode).toBe(200);
    await perto();
    expect(await rodar()).toHaveLength(1);
    await perto();
    await dono.query(`update conversa_enquetes set lembrete_auto_em = null where mensagem_id = $1`, [m.id]);
    await pedir(bia, 'POST', `/igrejas/${igreja}/conversa/${m.id}/voto`, { opcoes: [0] });
    expect(await rodar()).toHaveLength(0);
    await dono.end();
  });
  it('guardar mensagem: só quem guardou vê, aparece na conversa e na lista, some se apagada', async () => {
    const url = `/igrejas/${igreja}/ministerios/${min}/conversa`;
    const m = (await pedir(ana, 'POST', url, { texto: `Endereço do ensaio ${rodada}: Rua A, 10` })).json();
    const salvar = (t: string, salva: boolean, id = m.id) => pedir(t, 'PUT', `/igrejas/${igreja}/conversa/${id}/salva`, { salva });
    expect((await salvar(caio, true)).statusCode).toBe(404);
    expect((await salvar(bia, true, randomUUID())).statusCode).toBe(404);
    expect((await salvar(bia, true)).json()).toEqual({ salva: true });
    expect((await salvar(bia, true)).statusCode).toBe(200);
    const daBia = (await pedir(bia, 'GET', url)).json().itens.find((i: { id: string }) => i.id === m.id);
    expect(daBia.salva).toBe(true);
    const daAna = (await pedir(ana, 'GET', url)).json().itens.find((i: { id: string }) => i.id === m.id);
    expect(daAna.salva).toBeUndefined();
    const lista = (await pedir(bia, 'GET', `/igrejas/${igreja}/eu/salvas`)).json().itens as { ministerio: string; mensagem: { id: string; texto: string; salva: boolean } }[];
    expect(lista[0]).toMatchObject({ ministerio: 'Banda da noite', mensagem: { id: m.id, texto: `Endereço do ensaio ${rodada}: Rua A, 10`, salva: true } });
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/eu/salvas`)).json().itens.some((i: { mensagem: { id: string } }) => i.mensagem.id === m.id)).toBe(false);
    const biaId = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    const anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    // Pelo banco, ninguém guarda em nome de outra pessoa nem lê o que a outra guardou.
    await expect(comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) =>
      tx.execute(sql`insert into conversa_salvas (igreja_id, mensagem_id, usuario_id) values (${igreja}, ${m.id}, ${biaId})`))).rejects.toThrow();
    const vistas = await comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) => tx.execute(sql`select * from conversa_salvas where mensagem_id = ${m.id}`));
    expect(vistas.rows).toHaveLength(0);
    expect((await salvar(bia, false)).json()).toEqual({ salva: false });
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/salvas`)).json().itens.some((i: { mensagem: { id: string } }) => i.mensagem.id === m.id)).toBe(false);
    await salvar(bia, true);
    await pedir(ana, 'DELETE', `/igrejas/${igreja}/conversa/${m.id}`);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/eu/salvas`)).json().itens.some((i: { mensagem: { id: string } }) => i.mensagem.id === m.id)).toBe(false);
    expect((await salvar(bia, true)).statusCode).toBe(404);
  });
});
