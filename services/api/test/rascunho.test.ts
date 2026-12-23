import { randomUUID } from 'node:crypto';
import type { Culto } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco, type Banco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { rodarAvisos } from '../src/servicos/avisos.js';
import { cultosEmRascunho } from '../src/servicos/rascunho.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('escala em rascunho', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const dono = new pg.Client({ connectionString: URL_DONO });
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const email = (n: string) => `ra-${n}-${rodada}@exemplo.com`;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  const rodar = () => rodarAvisos(banco, { enviador, segredo: SEGREDO_TESTE, urlPublica: 'https://app.teste', limite: 1000 });
  const para = (n: string) => enviador.mensagens.filter((m) => m.para === email(n) && !/código/i.test(m.assunto));
  let lider: string; let ana: string; let bia: string; let igreja: string; let ministerio: string;
  let mLider: string; let mAna: string; let mBia: string; let usuarioAna: string;

  const novoCulto = async (d: number) => (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(d), ministerioId: ministerio })).json().id as string;
  const ver = async (token: string, id: string) =>
    ((await pedir(token, 'GET', `/igrejas/${igreja}/cultos`)).json().itens as Culto[]).find((c) => c.id === id)!;
  const escalar = (culto: string, corpo: object) => pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, corpo);
  const publicar = (token: string, ...cultoIds: string[]) => pedir(token, 'POST', `/igrejas/${igreja}/escala/publicar`, { cultoIds });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    await dono.connect();
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); await dono.end(); };
    [lider, ana, bia] = [await logar(app, enviador, email('lider')), await logar(app, enviador, email('ana')), await logar(app, enviador, email('bia'))];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Rascunho ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const usuario = async (t: string) => (await pedir(t, 'GET', '/eu')).json().usuario.id as string;
    usuarioAna = await usuario(ana);
    const [uLider, uBia] = [await usuario(lider), await usuario(bia)];
    const membro = (u: string) => membros.find((m) => m.usuarioId === u)!.id;
    [mLider, mAna, mBia] = [membro(uLider), membro(usuarioAna), membro(uBia)];
    ministerio = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, {
      nome: 'Banda', vagas: [{ instrumento: 'baixo', quantidade: 1 }, { instrumento: 'voz', quantidade: 1 }],
    })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${ministerio}/membros`, { membros: [
      { membroId: mAna, instrumentos: ['baixo'] }, { membroId: mBia, instrumentos: ['baixo', 'voz'] },
    ] });
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança vê quem está em rascunho; a banda sabe só que está sendo montada', async () => {
    const c = await novoCulto(10);
    const r = await escalar(c, { membroId: mAna, funcao: 'Baixo', rascunho: true });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ escalaEmRascunho: true, escala: [{ funcao: 'Baixo', rascunho: true }] });
    expect(await ver(ana, c)).toMatchObject({ escalaEmRascunho: true, escala: [] });
    const escalaId = r.json().escala[0].id as string;
    // Nem sabendo o id a pessoa responde ou oferece a vaga.
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${escalaId}/confirmacao`, { confirmacao: 'confirmado' })).statusCode).toBe(404);
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${escalaId}/troca`, {})).statusCode).toBe(404);
    // A regra está no banco, não só na rota.
    const linhas = await comContexto(banco, { igrejaId: igreja, usuarioId: usuarioAna }, async (tx) => (await tx.execute(`select id from escalas where culto_id = '${c}'`)).rows);
    expect(linhas).toEqual([]);
  });

  it('sem dizer nada, avisa na hora num encontro comum e segue o rascunho onde já existe', async () => {
    const c = await novoCulto(11);
    expect((await escalar(c, { membroId: mAna, funcao: 'Baixo' })).json().escala[0].rascunho).toBe(false);
    await escalar(c, { membroId: mBia, funcao: 'Voz', rascunho: true });
    const e = (await escalar(c, { convidado: { nome: 'Davi' }, funcao: 'Bateria' })).json().escala as Culto['escala'];
    expect(e.map((x) => [x.funcao, x.rascunho])).toEqual([['Baixo', false], ['Voz', true], ['Bateria', true]]);
    // Quem já estava publicado continua à vista da banda.
    expect((await ver(bia, c)).escala.map((x) => x.funcao)).toEqual(['Baixo']);
    // Pedir para avisar alguém que já está em rascunho publica só essa pessoa.
    const depois = (await escalar(c, { membroId: mBia, funcao: 'Voz', rascunho: false })).json().escala as Culto['escala'];
    expect(depois.filter((x) => x.rascunho).map((x) => x.funcao)).toEqual(['Bateria']);
    expect(depois).toHaveLength(3);
  });

  it('não avisa, não cobra e não põe em planilha nem agenda antes de publicar', async () => {
    const c = await novoCulto(2);
    await escalar(c, { membroId: mAna, funcao: 'Baixo', rascunho: true });
    await dono.query(`update escalas set criado_em = now() - interval '30 hours' where culto_id = $1`, [c]);
    const agenda = new URL((await pedir(ana, 'POST', '/eu/agenda')).json().url as string).pathname;
    const antes = para('ana').length;
    await rodar();
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/cobrar`)).json()).toEqual({ avisados: 0, semEmail: [], noCelular: 0 });
    await pedir(lider, 'PATCH', `/igrejas/${igreja}/cultos/${c}`, { local: 'Salão novo' });
    expect(para('ana')).toHaveLength(antes);
    const mes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(new Date(dia(2)));
    const csv = async () => (await pedir(lider, 'GET', `/igrejas/${igreja}/escala-do-mes?mes=${mes}`)).body.split('\n').find((l) => l.includes('Salão novo'))!;
    expect(await csv()).not.toContain('Baixo');
    expect((await app.inject({ url: agenda })).body).not.toContain('Salão novo');

    expect((await publicar(lider, c)).json()).toEqual({ encontros: 1, pessoas: 1 });
    expect(await csv()).toContain('Baixo');
    expect((await app.inject({ url: agenda })).body).toContain('Salão novo');
  });

  it('ao publicar, a banda vê e recebe o aviso mesmo que o rascunho seja antigo', async () => {
    const c = await novoCulto(12);
    await escalar(c, { membroId: mAna, funcao: 'Baixo', rascunho: true });
    await escalar(c, { membroId: mBia, funcao: 'Voz' });
    await dono.query(`update escalas set criado_em = criado_em - interval '9 days' where culto_id = $1`, [c]);
    expect((await publicar(ana, c)).statusCode).toBe(403);
    expect((await publicar(lider, c, randomUUID())).json()).toEqual({ encontros: 1, pessoas: 2 });
    expect((await publicar(lider, c)).json()).toEqual({ encontros: 0, pessoas: 0 });
    const visto = await ver(ana, c);
    expect(visto.escalaEmRascunho).toBe(false);
    expect(visto.escala.map((e) => e.funcao)).toEqual(['Baixo', 'Voz']);
    const antes = [para('ana').length, para('bia').length];
    await rodar();
    expect(para('ana')).toHaveLength(antes[0]!); // Os 2 minutos de espera contam de agora.
    await dono.query(`update escalas set criado_em = criado_em - interval '3 minutes' where culto_id = $1`, [c]);
    await rodar();
    await rodar();
    expect(para('ana').slice(antes[0]).filter((m) => m.assunto.startsWith('Você está na escala'))).toHaveLength(1);
    expect(para('bia').slice(antes[1]).filter((m) => m.assunto.startsWith('Você está na escala'))).toHaveLength(1);
    const frases = JSON.stringify((await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json());
    expect(frases).toContain('publicou a escala');
  });

  it('não oferece "Quer tocar?" enquanto houver rascunho', async () => {
    const c = await novoCulto(13);
    const vagas = async () => (await pedir(bia, 'GET', `/igrejas/${igreja}/vagas-abertas`)).json().itens.map((v: { cultoId: string }) => v.cultoId);
    expect(await vagas()).toContain(c);
    await escalar(c, { membroId: mAna, funcao: 'Baixo', rascunho: true });
    expect(await vagas()).not.toContain(c);
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/cultos/${c}/pegar-vaga`, { funcao: 'Baixo' })).statusCode).toBe(409);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/chamar-vagas`)).json().erro).toBe('em_rascunho');
    await publicar(lider, c);
    expect(await vagas()).toContain(c); // Falta a voz.
  });

  it('copiar escala e montar as semanas também ficam em rascunho; quem entrou por fora não duplica', async () => {
    const de = await novoCulto(14);
    await escalar(de, { membroId: mAna, funcao: 'Baixo' });
    await escalar(de, { membroId: mLider, funcao: 'Voz' });
    const c = await novoCulto(21);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${c}/copiar-escala/${de}?rascunho=true`);
    expect(r.json().culto.escala.map((e: { rascunho: boolean }) => e.rascunho)).toEqual([true, true]);
    // A mesma pessoa entra publicada na mesma função por outro caminho (como ao assumir uma troca).
    await dono.query(`insert into escalas (igreja_id, culto_id, membro_id, funcao) values ($1, $2, $3, 'Baixo')`, [igreja, c, mAna]);
    expect((await publicar(lider, c)).json()).toEqual({ encontros: 1, pessoas: 1 });
    expect((await ver(ana, c)).escala.map((e) => e.funcao).sort()).toEqual(['Baixo', 'Voz']);

    const outro = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Jovens', encontros: [{ dia: 6, hora: '19:00', nome: 'Jovens' }] })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${outro}/membros`, { membros: [{ membroId: mBia, instrumentos: ['baixo'] }] });
    const g = await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${outro}/cultos/gerar`, { semanas: 2, escalar: true, rascunho: true });
    expect(g.statusCode).toBe(201);
    const linhas = (g.json().cultos as Culto[]).flatMap((x) => x.escala);
    expect(linhas.length).toBeGreaterThan(0);
    expect(linhas.every((e) => e.rascunho)).toBe(true);
  });

  it('não pede "como foi" a quem ficou em rascunho', async () => {
    const c = await novoCulto(16);
    await escalar(c, { membroId: mAna, funcao: 'Baixo', rascunho: true });
    await escalar(c, { membroId: mBia, funcao: 'Voz', rascunho: false });
    await dono.query(`update cultos set data = now() - interval '3 hours' where id = $1`, [c]);
    for (const t of [ana, bia]) {
      expect((await pedir(t, 'POST', '/eu/push', {
        endpoint: `https://fcm.googleapis.com/fcm/send/ra-${randomUUID()}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
      })).statusCode).toBeLessThan(300);
    }
    const { rows } = await dono.query(`select usuario_id from mgb_retornos_pedir(1000) where culto_id = $1`, [c]);
    expect(rows).toHaveLength(1);
    expect(rows[0].usuario_id).not.toBe(usuarioAna);
  });

  it('não conta rascunho de outra igreja', async () => {
    const c = await novoCulto(15);
    await escalar(c, { membroId: mAna, funcao: 'Baixo', rascunho: true });
    const outra = (await pedir(ana, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id as string;
    expect(await comContexto(banco, { igrejaId: outra, usuarioId: usuarioAna }, (tx) => cultosEmRascunho(tx, [c]))).toEqual(new Set());
    const r = await pedir(ana, 'POST', `/igrejas/${outra}/escala/publicar`, { cultoIds: [c] });
    expect(r.json()).toEqual({ encontros: 0, pessoas: 0 });
    expect((await ver(lider, c)).escalaEmRascunho).toBe(true);
  });
});
