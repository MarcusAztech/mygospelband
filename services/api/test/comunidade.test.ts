import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('banco da comunidade', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let dono: pg.Client;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string; let musico: string; let outro: string; let revisor: string;
  let igreja: string; let outraIgreja: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const pedido = { tipo: 'autor', autorizadoPor: 'Fulano Autor', comprovacao: 'E-mail do autor de 10/12', declaro: true };
  type Linha = { id: string; titulo: string; camada: string };
  const criar = async (titulo: string) => (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, {
    titulo: `${titulo} ${rodada}`, origemDeclarada: 'Composição', temas: ['ceia'],
    versao: { nome: 'Ao vivo', tom: 'G', links: ['https://youtu.be/abc'], observacoes: 'segredo da banda' },
  })).json().id as string;
  const enviar = async (musicaId: string) => (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${musicaId}/publicacao`, pedido)).json().id as string;
  const naOutra = async (titulo: string) => ((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas?limite=1000`)).json().itens as Linha[])
    .find((m) => m.titulo === `${titulo} ${rodada}`);

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
    lider = await logar(app, enviador, `cl-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `cm-${rodada}@exemplo.com`);
    outro = await logar(app, enviador, `co-${rodada}@exemplo.com`);
    revisor = await logar(app, enviador, `cr-${rodada}@exemplo.com`);
    await dono.query('insert into revisores (usuario_id) select id from usuarios where email = $1', [`cr-${rodada}@exemplo.com`]);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Comunidade ${rodada}` })).json().id;
    outraIgreja = (await pedir(outro, 'POST', '/igrejas', { nome: `Vizinha ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança publica, com quem autorizou e a declaração, uma vez só', async () => {
    const id = await criar('Envio');
    const url = `/igrejas/${igreja}/musicas/${id}/publicacao`;
    expect((await pedir(musico, 'POST', url, pedido)).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', url, { ...pedido, declaro: false })).statusCode).toBe(400);
    expect((await pedir(lider, 'POST', url, { ...pedido, autorizadoPor: '' })).statusCode).toBe(400);
    const r = await pedir(lider, 'POST', url, pedido);
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ situacao: 'publicada', dados: { versao: { tom: 'G' } } });
    expect(JSON.stringify(r.json().dados)).not.toContain('segredo');
    expect((await pedir(lider, 'POST', url, pedido)).statusCode).toBe(409);
    expect(await naOutra('Envio')).toMatchObject({ camada: 'comunidade' });
    // Quem publicou continua vendo só a original.
    const minhas = ((await pedir(lider, 'GET', `/igrejas/${igreja}/musicas?limite=1000`)).json().itens as Linha[]).filter((m) => m.titulo === `Envio ${rodada}`);
    expect(minhas.map((m) => m.camada)).toEqual(['igreja']);
  });

  it('quem não é revisor não vê os avisos', async () => {
    expect((await pedir(lider, 'GET', '/revisao/acesso')).json()).toEqual({ revisor: false });
    expect((await pedir(lider, 'GET', '/revisao')).statusCode).toBe(403);
  });

  it('publicada, a outra igreja vê, usa a versão de referência e não consegue alterar', async () => {
    const id = await criar('Publicada');
    await enviar(id);
    // O que a igreja muda depois do envio não vai para o público.
    await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${id}`, { titulo: `Mudou ${rodada}`, origemDeclarada: 'Composição' });
    const m = (await naOutra('Publicada'))!;
    const vista = (await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas/${m.id}`)).json();
    expect(vista).toMatchObject({ camada: 'comunidade', temas: ['ceia'], origemDeclarada: 'Autorizada por Fulano Autor' });
    expect(vista.versoes).toEqual([expect.objectContaining({ daIgreja: false, principal: true, tom: 'G', observacoes: null })]);
    const url = `/igrejas/${outraIgreja}/musicas/${m.id}/versoes`;
    expect((await pedir(outro, 'PUT', `${url}/${vista.versoes[0].id}`, { nome: 'X' })).statusCode).toBe(404);
    expect((await pedir(outro, 'DELETE', `${url}/${vista.versoes[0].id}`)).statusCode).toBe(404);
    // A versão própria convive com a de referência e vem primeiro.
    const comPropria = (await pedir(outro, 'POST', url, { nome: 'Nossa' })).json();
    expect(comPropria.versoes.map((v: { nome: string }) => v.nome)).toEqual(['Nossa', 'Ao vivo']);
    // A igreja que enviou não aparece para as outras.
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/publicacoes`)).json().itens).toEqual([]);
  });

  it('a igreja retira o que enviou; outra igreja não consegue; o repertório mantém o título', async () => {
    const pub = await enviar(await criar('Retirada'));
    const m = (await naOutra('Retirada'))!;
    await pedir(outro, 'POST', `/igrejas/${outraIgreja}/repertorios`, { nome: 'Com ela', itens: [{ musicaId: m.id }] });
    expect((await pedir(outro, 'POST', `/igrejas/${outraIgreja}/publicacoes/${pub}/retirada`)).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/publicacoes/${pub}/retirada`)).statusCode).toBe(200);
    expect(await naOutra('Retirada')).toBeUndefined();
    const rep = (await pedir(outro, 'GET', `/igrejas/${outraIgreja}/repertorios`)).json().itens[0];
    expect(rep.itens[0].titulo).toBe(`Retirada ${rodada}`);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas/${m.id}`)).json().versoes).toEqual([]);
    // Depois de retirada, dá para publicar de novo.
    const id = (await pedir(lider, 'GET', `/igrejas/${igreja}/publicacoes`)).json().itens.find((p: Linha) => p.id === pub).musicaId;
    expect(await enviar(id)).toBeTruthy();
  });

  it('aviso de problema chega ao revisor, que retira a música', async () => {
    const pub = await enviar(await criar('Avisada'));
    const m = (await naOutra('Avisada'))!;
    const url = `/musicas/${m.id}/denuncias`;
    expect((await pedir(outro, 'POST', url, { motivo: 'O autor não autorizou' })).statusCode).toBe(201);
    expect((await pedir(outro, 'POST', url, { motivo: 'De novo, sem duplicar' })).statusCode).toBe(201);
    const avisos = (await pedir(revisor, 'GET', '/revisao')).json().denuncias.filter((d: { musicaId: string }) => d.musicaId === m.id);
    expect(avisos).toEqual([expect.objectContaining({ motivo: 'O autor não autorizou', autorizadoPor: 'Fulano Autor', igreja: `Comunidade ${rodada}` })]);
    expect((await pedir(outro, 'POST', `/revisao/denuncias/${avisos[0].id}`, { retirar: true })).statusCode).toBe(403);
    expect((await pedir(revisor, 'POST', `/revisao/denuncias/${avisos[0].id}`, { retirar: true })).statusCode).toBe(200);
    expect(await naOutra('Avisada')).toBeUndefined();
    const lista = (await pedir(lider, 'GET', `/igrejas/${igreja}/publicacoes`)).json().itens;
    expect(lista.find((p: Linha) => p.id === pub).situacao).toBe('retirada');
  });

  it('o usuário da API não fura a revisão direto no banco', async () => {
    const cliente = new pg.Client({ connectionString: URL_APP });
    await cliente.connect();
    try {
      await expect(cliente.query('select * from revisores')).rejects.toThrow(/permission denied/);
      await expect(cliente.query('select mgb_tirar_do_catalogo(gen_random_uuid())')).rejects.toThrow(/permission denied/);
      await expect(cliente.query(`update publicacoes set situacao = 'publicada'`)).rejects.toThrow(/permission denied/);
      expect((await cliente.query(`select mgb_fila_revisao() as f`)).rows[0].f).toEqual({ denuncias: [] });
    } finally { await cliente.end(); }
  });
});
