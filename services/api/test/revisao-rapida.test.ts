import { randomUUID } from 'node:crypto';
import { RevisaoRapida } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { diaLocal, somarDias } from '../src/conteudo/dia.js';
import { montarRevisao } from '../src/conteudo/revisao-rapida.js';
import { buscarAula, TRILHAS } from '../src/conteudo/trilhas.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const HOJE = '2026-12-22';
const vencida = (aulaId: string, revisarEm = '2026-12-20') => ({ aulaId, revisarEm });
const doBaixo = TRILHAS.find((t) => t.instrumento === 'baixo')!.modulos.flatMap((m) => m.aulas);

describe('montar a revisão rápida', () => {
  const quatro = doBaixo.slice(2, 6).map((a) => a.id);
  it('traz um exercício de cada aula vencida, a mais antiga primeiro', () => {
    const r = montarRevisao([vencida(quatro[0]!), vencida(quatro[1]!, '2026-12-01'), vencida(quatro[2]!, HOJE)], ['baixo'], HOJE);
    expect(r.instrumento).toBe('baixo');
    expect(r.itens.map((i) => i.aulaId)).toEqual([quatro[1], quatro[0], quatro[2]]);
    for (const i of r.itens) expect(buscarAula(i.aulaId)!.exercicios).toContainEqual(i.exercicio);
  });
  it('com menos de três não vale a pena, e nunca passa de cinco', () => {
    expect(montarRevisao(quatro.slice(0, 2).map((id) => vencida(id)), ['baixo'], HOJE)).toEqual({ instrumento: null, minutos: 0, itens: [] });
    expect(montarRevisao(doBaixo.slice(2, 12).map((a) => vencida(a.id)), ['baixo'], HOJE).itens).toHaveLength(5);
  });
  it('um instrumento por vez: o praticado há menos tempo que tenha o bastante', () => {
    const violao = TRILHAS.find((t) => t.instrumento === 'violao')!.modulos.flatMap((m) => m.aulas).slice(2, 5).map((a) => vencida(a.id));
    const todas = [...quatro.map((id) => vencida(id)), ...violao];
    expect(montarRevisao(todas, ['violao', 'baixo'], HOJE).instrumento).toBe('violao');
    expect(montarRevisao(todas, ['voz', 'baixo', 'violao'], HOJE).instrumento).toBe('baixo');
  });
  it('não pede para afinar, muda de exercício com os dias e ignora aula que saiu', () => {
    const todas = doBaixo.map((a) => buscarAula(a.id)!);
    const aula = todas.find((a) => a.exercicios.filter((e) => e.tipo !== 'afinar').length > 1)!;
    const outras = doBaixo.filter((a) => a.id !== aula.id).slice(3, 5).map((a) => vencida(a.id));
    const noDia = (d: string) => montarRevisao([vencida(aula.id, '2026-01-01'), ...outras, vencida('sumiu-1-1')], ['baixo'], d).itens[0]!.exercicio;
    expect(noDia(HOJE)).not.toEqual(noDia(somarDias(HOJE, 1)));
    const comTudo = TRILHAS.flatMap((t) => montarRevisao(t.modulos.flatMap((m) => m.aulas).slice(0, 5).map((a) => vencida(a.id)), [t.instrumento], HOJE).itens);
    expect(comTudo.some((i) => i.exercicio.tipo === 'afinar')).toBe(false);
  });
});

describe.skipIf(!temBanco)('revisão rápida pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let dono: pg.Client;
  const enviador = new EnviadorMemoria();
  const email = `rev-${randomUUID().slice(0, 8)}@exemplo.com`;
  const hoje = diaLocal(new Date());
  let token: string;
  const pedir = (method: 'GET' | 'POST', url: string, payload?: object) => app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const guardada = async (aulaId: string) => (await dono.query('select melhor_nota, tentativas, concluida, revisar_em::text from progresso_aulas p join usuarios u on u.id = p.usuario_id where u.email = $1 and aula_id = $2', [email, aulaId])).rows[0];
  const ids = doBaixo.slice(2, 5).map((a) => a.id);

  beforeAll(async () => {
    await prepararCenario();
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
    token = await logar(app, enviador, email);
    for (const id of ids) await pedir('POST', `/aulas/${id}/resultado`, { nota: 80 });
  });
  afterAll(async () => { await fechar?.(); });

  it('só traz o que venceu, e a nota do exercício marca a próxima revisão sem mexer na melhor', async () => {
    const ver = async () => RevisaoRapida.parse((await pedir('GET', '/revisao-rapida')).json());
    expect((await ver()).itens).toEqual([]);
    await dono.query('update progresso_aulas set revisar_em = $2 where usuario_id = (select id from usuarios where email = $1)', [email, somarDias(hoje, -1)]);
    const r = await ver();
    expect(r.itens.map((i) => i.aulaId).sort()).toEqual([...ids].sort());
    expect(r.minutos).toBeGreaterThan(0);

    expect((await pedir('POST', `/aulas/${ids[0]}/resultado`, { nota: 100, refeitos: 1, soRevisao: true })).statusCode).toBe(200);
    expect(await guardada(ids[0]!)).toEqual({ melhor_nota: 80, tentativas: 1, concluida: true, revisar_em: somarDias(hoje, 3) });
    await pedir('POST', `/aulas/${ids[1]}/resultado`, { nota: 30, refeitos: 1, soRevisao: true });
    expect(await guardada(ids[1]!)).toEqual({ melhor_nota: 80, tentativas: 1, concluida: true, revisar_em: somarDias(hoje, 1) });
    expect((await ver()).itens).toEqual([]);
  });

  it('um exercício só não conclui aula que a pessoa não fez', async () => {
    const outra = doBaixo[8]!.id;
    expect((await pedir('POST', `/aulas/${outra}/resultado`, { nota: 100, refeitos: 1, soRevisao: true })).statusCode).toBe(409);
    expect(await guardada(outra)).toBeUndefined();
    expect((await app.inject({ url: '/v1/revisao-rapida' })).statusCode).toBe(401);
  });
});
