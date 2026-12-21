import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO, type Cenario } from './ajuda.js';

describe.skipIf(!temBanco)('prontidão da equipe para o culto', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let c: Cenario;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string;
  let musico: string;
  let outro: string;
  let igreja: string;
  let outraIgreja: string;
  let membroLider: string;
  let membroMusico: string;
  let culto: string;
  let musicaA: string;
  let musicaB: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const ver = async (token: string, id = culto) => (await pedir(token, 'GET', `/igrejas/${igreja}/cultos/${id}/prontidao`)).json();
  const marcar = (token: string, musicaId: string, estado: string) =>
    pedir(token, 'PUT', `/igrejas/${igreja}/musicas/${musicaId}/preparo`, { estado });

  beforeAll(async () => {
    c = await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    lider = await logar(app, enviador, `pl-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `pm-${rodada}@exemplo.com`);
    outro = await logar(app, enviador, `po-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Pronta ${rodada}` })).json().id;
    outraIgreja = (await pedir(outro, 'POST', '/igrejas', { nome: `Outra P ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const membros: { id: string; papel: string }[] = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens;
    membroLider = membros.find((m) => m.papel === 'lider')!.id;
    membroMusico = membros.find((m) => m.papel === 'musico')!.id;
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 86_400_000).toISOString() })).json().id;
    const criar = async (titulo: string) =>
      (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json().id;
    musicaA = await criar('Canção A');
    musicaB = await criar('Canção B');
  });
  afterAll(async () => { await fechar?.(); });

  it('sem escala nem repertório não inventa percentual', async () => {
    expect(await ver(lider)).toEqual({ cultoId: culto, percentual: null, pessoas: [], musicas: [] });
  });

  it('todo mundo começa em 0% e cada pessoa conta uma vez, mesmo com duas funções', async () => {
    const escala = `/igrejas/${igreja}/cultos/${culto}/escala`;
    await pedir(lider, 'POST', escala, { membroId: membroLider, funcao: 'Teclado' });
    await pedir(lider, 'POST', escala, { membroId: membroLider, funcao: 'Voz' });
    await pedir(lider, 'POST', escala, { membroId: membroMusico, funcao: 'Baixo' });
    // A mesma música duas vezes (abertura e fim) é um treino só.
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`,
      { itens: [{ musicaId: musicaA, tom: 'G' }, { musicaId: musicaB }, { musicaId: musicaA }] });
    const p = await ver(lider);
    expect(p.percentual).toBe(0);
    expect(p.pessoas).toHaveLength(2);
    expect(p.pessoas.find((x: { membroId: string }) => x.membroId === membroLider).funcoes).toEqual(['Teclado', 'Voz']);
    expect(p.musicas.map((m: { titulo: string }) => m.titulo)).toEqual(['Canção A', 'Canção B']);
  });

  it('a marcação do músico muda o percentual dele, da música e da equipe', async () => {
    expect((await marcar(musico, musicaA, 'pronta')).json()).toEqual({ musicaId: musicaA, estado: 'pronta', rever: false });
    await marcar(musico, musicaB, 'treinando');
    const p = await ver(lider);
    // Músico 75, líder 0: equipe 37,5 e quem mais precisa de ajuda vem primeiro.
    expect(p.percentual).toBe(38);
    expect(p.pessoas.map((x: { membroId: string; percentual: number }) => [x.membroId, x.percentual]))
      .toEqual([[membroLider, 0], [membroMusico, 75]]);
    expect(p.musicas).toMatchObject([{ musicaId: musicaA, tom: 'G', percentual: 50 }, { musicaId: musicaB, percentual: 25 }]);
  });

  it('o músico vê só o próprio preparo, sem os números da equipe', async () => {
    const p = await ver(musico);
    expect(p.percentual).toBeNull();
    expect(p.pessoas.map((x: { membroId: string }) => x.membroId)).toEqual([membroMusico]);
    expect(p.pessoas[0].musicas.map((m: { estado: string }) => m.estado)).toEqual(['pronta', 'treinando']);
    expect(p.musicas.map((m: { percentual: number | null }) => m.percentual)).toEqual([null, null]);
  });

  it('convidado de fora não entra na conta', async () => {
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { convidado: { nome: 'Visita' }, funcao: 'Bateria' });
    expect(r.statusCode).toBe(201);
    expect((await ver(lider)).pessoas).toHaveLength(2);
  });

  it('dá para voltar atrás na marcação', async () => {
    expect((await marcar(musico, musicaB, 'nao_comecei')).statusCode).toBe(200);
    expect((await ver(musico)).pessoas[0].percentual).toBe(50);
  });

  it('quem recusou a escala não puxa a equipe para baixo', async () => {
    const escala = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens[0].escala as { id: string; membroId: string }[];
    for (const e of escala.filter((x) => x.membroId === membroLider)) {
      await pedir(lider, 'POST', `/igrejas/${igreja}/escalas/${e.id}/confirmacao`, { confirmacao: 'recusado' });
    }
    const p = await ver(lider);
    expect(p.pessoas.map((x: { membroId: string }) => x.membroId)).toEqual([membroMusico]);
    expect(p.percentual).toBe(50);
  });

  it('marcação "pronta" com mais de 90 dias pede revisão e vale como treinando', async () => {
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    // O gatilho de alterado_em só roda em UPDATE, então a linha antiga entra por INSERT.
    await dono.query('delete from preparos where membro_id = $1', [membroMusico]);
    await dono.query(`insert into preparos (igreja_id, membro_id, musica_id, estado, alterado_em)
      values ($1, $2, $3, 'pronta', now() - interval '91 days')`, [igreja, membroMusico, musicaA]);
    await dono.end();
    expect((await ver(musico)).pessoas[0]).toMatchObject({ percentual: 25, musicas: [{ estado: 'treinando', rever: true }, { estado: 'nao_comecei', rever: false }] });
    // Marcar de novo renova, mesmo sem mudar o estado guardado.
    await marcar(musico, musicaA, 'pronta');
    expect((await ver(musico)).pessoas[0].musicas[0]).toMatchObject({ estado: 'pronta', rever: false });
  });

  it('não marca música que a igreja não enxerga nem mostra culto de outra igreja', async () => {
    expect((await marcar(musico, c.musicaDeA, 'pronta')).statusCode).toBe(404);
    expect((await marcar(musico, musicaA, 'quase')).statusCode).toBe(400);
    expect((await pedir(outro, 'GET', `/igrejas/${igreja}/cultos/${culto}/prontidao`)).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/cultos/${culto}/prontidao`)).statusCode).toBe(404);
    expect((await pedir(outro, 'PUT', `/igrejas/${outraIgreja}/musicas/${musicaA}/preparo`, { estado: 'pronta' })).statusCode).toBe(404);
  });
});
