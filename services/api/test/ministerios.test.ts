import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const AVATAR = `p1:112233,FFCC99,AA3300:${'.'.repeat(16)}${'0'.repeat(16)}${'1'.repeat(200)}${'2'.repeat(24)}`;

describe.skipIf(!temBanco)('ministérios, instrumentos da igreja, convidado e avatar', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  let lider: string;
  let musico: string;
  let estranho: string;
  let igreja: string;
  let membroMusico: string;
  let ministerio: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    lider = await logar(app, enviador, `min-lider-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `min-musico-${rodada}@exemplo.com`);
    estranho = await logar(app, enviador, `min-estranho-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Ministérios ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    membroMusico = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens
      .find((m: { papel: string }) => m.papel === 'musico').id;
  });
  afterAll(async () => { await fechar?.(); });

  it('o líder cria o ministério com os campos novos; o músico não pode', async () => {
    const corpo = {
      nome: 'Louvor de domingo', local: 'Templo principal', tipoBanda: 'Banda completa', nivel: 'intermediario',
      cor: '#7C3AED', encontros: [{ dia: 0, hora: '19:00', nome: 'Culto da família' }, { dia: 4, hora: '20:00', nome: 'Ensaio' }],
    };
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/ministerios`, corpo)).statusCode).toBe(403);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, corpo);
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ ...corpo, membros: [], proximoCulto: null });
    ministerio = r.json().id;
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'X', nivel: 'expert' })).statusCode).toBe(400);
  });

  it('altera só os campos enviados', async () => {
    const r = await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}`, { nome: 'Louvor', nivel: 'misto' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ nome: 'Louvor', nivel: 'misto', local: 'Templo principal', tipoBanda: 'Banda completa', vagas: null });
  });

  it('guarda as vagas da escala e recusa instrumento repetido', async () => {
    const vagas = [{ instrumento: 'voz', quantidade: 2 }, { instrumento: 'teclado', quantidade: 1 }];
    const r = await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}`, { nome: 'Louvor', vagas });
    expect(r.json().vagas).toEqual(vagas);
    const repetido = [{ instrumento: 'voz', quantidade: 1 }, { instrumento: 'voz', quantidade: 2 }];
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}`, { nome: 'Louvor', vagas: repetido })).statusCode).toBe(400);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}`, { nome: 'Louvor', vagas: [{ instrumento: 'outro', quantidade: 1 }] })).statusCode).toBe(400);
  });

  it('define os membros com mais de um instrumento e mostra o avatar', async () => {
    expect((await pedir(musico, 'PUT', '/eu/avatar', { avatar: 'p1:zz' })).statusCode).toBe(400);
    expect((await pedir(musico, 'PUT', '/eu/avatar', { avatar: AVATAR })).statusCode).toBe(200);
    expect((await pedir(musico, 'GET', '/eu')).json().usuario.avatar).toBe(AVATAR);

    const r = await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}/membros`,
      { membros: [{ membroId: membroMusico, instrumentos: ['violao', 'voz'] }] });
    expect(r.statusCode).toBe(200);
    expect(r.json().membros).toEqual([expect.objectContaining({ membroId: membroMusico, avatar: AVATAR, instrumentos: ['violao', 'voz'] })]);

    const lista = (await pedir(musico, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens;
    expect(lista.map((m: { id: string }) => m.id)).toContain(ministerio);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens
      .find((m: { id: string }) => m.id === membroMusico).avatar).toBe(AVATAR);
  });

  it('quem entra pela igreja (criar ou convite) já aparece no ministério padrão', async () => {
    const lista = (await pedir(musico, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens;
    const padrao = lista.find((m: { id: string }) => m.id !== ministerio);
    expect(padrao.nome).toBe('Louvor');
    expect(padrao.membros.map((m: { membroId: string }) => m.membroId)).toContain(membroMusico);
    expect(padrao.membros).toHaveLength(2);
  });

  it('quem não é da igreja não vê nem mexe', async () => {
    expect((await pedir(estranho, 'GET', `/igrejas/${igreja}/ministerios`)).statusCode).toBe(404);
    const outra = (await pedir(estranho, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    // Ministério de outra igreja não aparece pelo id.
    expect((await pedir(estranho, 'PUT', `/igrejas/${outra}/ministerios/${ministerio}`, { nome: 'Roubado' })).statusCode).toBe(404);
    // Membro de outra igreja não entra.
    const r = await pedir(estranho, 'POST', `/igrejas/${outra}/ministerios`, { nome: 'Meu' });
    const fora = await pedir(estranho, 'PUT', `/igrejas/${outra}/ministerios/${r.json().id}/membros`,
      { membros: [{ membroId: membroMusico, instrumentos: [] }] });
    expect(fora.statusCode).toBe(422);
  });

  it('instrumentos da igreja: o líder define, todos veem', async () => {
    const itens = [{ instrumento: 'teclado', nome: 'Teclado Yamaha' }, { instrumento: 'bateria', nome: 'Bateria do templo', quantidade: 2 }];
    expect((await pedir(musico, 'PUT', `/igrejas/${igreja}/instrumentos`, { itens })).statusCode).toBe(403);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/instrumentos`, { itens })).statusCode).toBe(200);
    const lista = (await pedir(musico, 'GET', `/igrejas/${igreja}/instrumentos`)).json().itens;
    expect(lista.map((i: { nome: string; quantidade: number }) => [i.nome, i.quantidade]))
      .toEqual([['Teclado Yamaha', 1], ['Bateria do templo', 2]]);
  });

  it('culto do ministério: mesma pessoa em dois instrumentos e convidado de fora', async () => {
    const data = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const c = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data, ministerioId: ministerio });
    expect(c.statusCode).toBe(201);
    expect(c.json().ministerioId).toBe(ministerio);
    const culto = c.json().id;
    const url = `/igrejas/${igreja}/cultos/${culto}/escala`;
    await pedir(lider, 'POST', url, { membroId: membroMusico, funcao: 'Violão' });
    await pedir(lider, 'POST', url, { membroId: membroMusico, funcao: 'Voz' });
    const conv = await pedir(lider, 'POST', url, { convidado: { nome: 'Pedro Baixista', contato: '+55 11 99999-0000' }, funcao: 'Baixo' });
    expect(conv.statusCode).toBe(201);
    expect(conv.json().escala).toHaveLength(3);
    expect(conv.json().escala[2]).toMatchObject({ nome: 'Pedro Baixista', convidado: true, membroId: null, contato: '+55 11 99999-0000' });
    // Os dois juntos, ou nenhum, é erro.
    expect((await pedir(lider, 'POST', url, { funcao: 'Baixo' })).statusCode).toBe(400);
    expect((await pedir(lider, 'POST', url, { membroId: membroMusico, convidado: { nome: 'Ana' }, funcao: 'Baixo' })).statusCode).toBe(400);

    // O músico vê a escala, mas não o contato do convidado.
    const doMinisterio = (await pedir(musico, 'GET', `/igrejas/${igreja}/cultos?ministerioId=${ministerio}`)).json().itens;
    expect(doMinisterio).toHaveLength(1);
    expect(doMinisterio[0].escala.find((e: { convidado: boolean }) => e.convidado).contato).toBeNull();
    const meu = (await pedir(musico, 'GET', `/igrejas/${igreja}/ministerios`)).json().itens
      .find((m: { id: string }) => m.id === ministerio);
    expect(new Date(meu.proximoCulto).toISOString()).toBe(data);
  });

  it('apagar o ministério mantém os cultos', async () => {
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/ministerios/${ministerio}`)).statusCode).toBe(204);
    const cultos = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    expect(cultos[0].ministerioId).toBeNull();
  });
});
