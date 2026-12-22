import { randomUUID } from 'node:crypto';
import { QualidadeNotas } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('nota contestada', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let dono: pg.Client;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let musico: string, revisor: string;
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const avaliacao = { tipo: 'cordas', nota: 40, entrada: 'microfone', confianca: 'baixa', contestada: null };
  const qualidade = async () => QualidadeNotas.parse((await pedir(revisor, 'GET', '/revisao/qualidade-notas')).json());

  beforeAll(async () => {
    await prepararCenario();
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
    musico = await logar(app, enviador, `cm-${rodada}@exemplo.com`);
    revisor = await logar(app, enviador, `cv-${rodada}@exemplo.com`);
    await dono.query('insert into revisores (usuario_id) select id from usuarios where email = $1', [`cv-${rodada}@exemplo.com`]);
  });
  afterAll(async () => { await fechar?.(); });

  it('a contestação vai com o resultado da aula e aparece só somada, sem dizer de quem é', async () => {
    const antes = await qualidade();
    const r = await pedir(musico, 'POST', '/aulas/baixo-1-1/resultado', { nota: 70, avaliacoes: [
      { ...avaliacao, contestada: 'nao_ouviu' }, avaliacao, { ...avaliacao, entrada: 'midi', confianca: 'alta', nota: 100 }] });
    expect(r.statusCode).toBe(200);
    const depois = await qualidade();
    expect(depois.total - antes.total).toBe(3);
    expect(depois.contestadas - antes.contestadas).toBe(1);
    const linha = (q: QualidadeNotas) => q.itens.find((i) => i.tipo === 'cordas' && i.entrada === 'microfone' && i.confianca === 'baixa');
    expect(linha(depois)!.total - (linha(antes)?.total ?? 0)).toBe(2);
    expect((linha(depois)!.motivos.nao_ouviu ?? 0) - (linha(antes)?.motivos.nao_ouviu ?? 0)).toBe(1);
    expect(JSON.stringify(depois)).not.toContain(rodada);
  });

  it('vale também para o treino de música', async () => {
    const igreja = (await pedir(musico, 'POST', '/igrejas', { nome: `Contesta ${rodada}` })).json().id;
    const musica = (await pedir(musico, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Canção C', origemDeclarada: 'teste' })).json().id;
    const antes = await qualidade();
    const r = await pedir(musico, 'POST', `/igrejas/${igreja}/musicas/${musica}/treinos`, { instrumento: 'baixo', inteira: false, nota: 70, bpm: 80,
      avaliacoes: [{ ...avaliacao, tipo: 'batida', contestada: 'fora_do_tempo' }] });
    expect(r.statusCode).toBe(201);
    expect((await qualidade()).contestadas - antes.contestadas).toBe(1);
  });

  it('vale também para a prova tocada do nivelamento', async () => {
    const respostas = { instrumento: 'baixo', experiencia: 'nunca', leCifra: false, tocaNoCulto: false };
    const antes = await qualidade();
    const r = await pedir(musico, 'POST', '/nivelamentos', { ...respostas, prova: [
      { nivel: 1, nota: 70, avaliacao: { ...avaliacao, contestada: 'nao_ouviu' } }, { nivel: 2, nota: 40, avaliacao }] });
    expect(r.statusCode).toBe(201);
    const depois = await qualidade();
    expect(depois.total - antes.total).toBe(2);
    expect(depois.contestadas - antes.contestadas).toBe(1);

    // Só as perguntas, ou degrau sem avaliação (app antigo), não contam nota nenhuma.
    expect((await pedir(musico, 'POST', '/nivelamentos', respostas)).statusCode).toBe(201);
    expect((await pedir(musico, 'POST', '/nivelamentos', { ...respostas, prova: [{ nivel: 1, nota: 80 }] })).statusCode).toBe(201);
    expect((await qualidade()).total).toBe(depois.total);
  });

  it('o app antigo, sem avaliações, continua valendo', async () => {
    expect((await pedir(musico, 'POST', '/aulas/baixo-1-1/resultado', { nota: 90 })).statusCode).toBe(200);
  });

  it('recusa motivo inventado e só o revisor vê a qualidade', async () => {
    expect((await pedir(musico, 'POST', '/aulas/baixo-1-1/resultado', { nota: 70, avaliacoes: [{ ...avaliacao, contestada: 'porque sim' }] })).statusCode).toBe(400);
    expect((await pedir(musico, 'GET', '/revisao/qualidade-notas')).statusCode).toBe(403);
  });
});
