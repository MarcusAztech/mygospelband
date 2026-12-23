import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('chamada do encontro', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let igreja: string; let membroAna: string;
  let agora: string; let depois: string; let escalaAgora: string; let escalaDepois: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    lider = await logar(app, enviador, `ch-lider-${rodada}@exemplo.com`);
    ana = await logar(app, enviador, `ch-ana-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Chamada ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    const idAna = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    membroAna = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { usuarioId: string }) => m.usuarioId === idAna).id;
    agora = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3_600_000).toISOString(), tipo: 'ensaio' })).json().id;
    depois = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86_400_000).toISOString() })).json().id;
    escalaAgora = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${agora}/escala`, { membroId: membroAna, funcao: 'Voz' })).json().escala[0].id;
    escalaDepois = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${depois}/escala`, { membroId: membroAna, funcao: 'Voz' })).json().escala[0].id;
  });
  afterAll(async () => { await fechar?.(); });

  it('a liderança marca quem veio; abre 3 horas antes; o músico não marca', async () => {
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/escalas/${escalaAgora}/presenca`, { presente: true })).statusCode).toBe(403);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/escalas/${escalaDepois}/presenca`, { presente: true })).statusCode).toBe(422);
    const r = await pedir(lider, 'PUT', `/igrejas/${igreja}/escalas/${escalaAgora}/presenca`, { presente: false });
    expect(r.statusCode).toBe(200);
    const c = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((x: { id: string }) => x.id === agora);
    expect(c.escala[0].presente).toBe(false);
    await pedir(lider, 'PUT', `/igrejas/${igreja}/escalas/${escalaAgora}/presenca`, { presente: null });
    const h = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens as { frase: string }[];
    expect(h.some((i) => i.frase.includes('faltou (Voz)'))).toBe(true);
  });

  it('a própria pessoa marca "Cheguei" perto da hora; a liderança vê; ninguém marca pelos outros', async () => {
    // Longe do encontro: fora da hora.
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/escalas/${escalaDepois}/cheguei`, { chegou: true })).statusCode).toBe(422);
    // A liderança não marca pela Ana.
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/escalas/${escalaAgora}/cheguei`, { chegou: true })).statusCode).toBe(404);
    const r = await pedir(ana, 'PUT', `/igrejas/${igreja}/escalas/${escalaAgora}/cheguei`, { chegou: true });
    expect(r.statusCode).toBe(200);
    expect(r.json().chegouEm).not.toBeNull();
    const c = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((x: { id: string }) => x.id === agora);
    expect(c.escala[0].chegouEm).toBe(r.json().chegouEm);
    // Não mexe na presença: a chamada continua com a liderança.
    expect(c.escala[0].presente).toBeNull();
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/escalas/${escalaAgora}/cheguei`, { chegou: false })).json().chegouEm).toBeNull();
    // Quem recusou não marca.
    await pedir(ana, 'POST', `/igrejas/${igreja}/escalas/${escalaAgora}/confirmacao`, { confirmacao: 'recusado' });
    expect((await pedir(ana, 'PUT', `/igrejas/${igreja}/escalas/${escalaAgora}/cheguei`, { chegou: true })).statusCode).toBe(404);
  });
});
