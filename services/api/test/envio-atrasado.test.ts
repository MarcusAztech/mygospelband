import { randomUUID } from 'node:crypto';
import { TreinoDoDia, TreinosRapidos } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { diaLocal, somarDias } from '../src/conteudo/dia.js';
import { criarBanco } from '../src/db/cliente.js';
import { quandoFoi } from '../src/servicos/envio.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const DIA = 86_400_000;

describe('quando a prática foi feita', () => {
  const agora = new Date('2026-12-23T12:00:00Z');
  it('vale a hora do aparelho até 14 dias atrás; fora disso, a do servidor', () => {
    expect(quandoFoi(undefined, agora)).toEqual(agora);
    expect(quandoFoi('2026-12-21T10:00:00Z', agora)).toEqual(new Date('2026-12-21T10:00:00Z'));
    expect(quandoFoi('2026-12-01T10:00:00Z', agora)).toEqual(agora);
    expect(quandoFoi('2026-12-24T10:00:00Z', agora)).toEqual(agora);
  });
});

describe.skipIf(!temBanco)('nota feita sem internet e enviada depois', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const hoje = diaLocal(new Date());
  const entrar = (quem: string) => logar(app, enviador, `${quem}-envio-${randomUUID().slice(0, 8)}@exemplo.com`);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const semana = async (token: string) => TreinoDoDia.parse((await pedir(token, 'GET', '/treino-do-dia')).json()).semana;
  const minutosEm = async (token: string, dia: string) => (await semana(token)).find((d) => d.dia === dia)!.minutos;
  const haDias = (n: number) => new Date(Date.now() - n * DIA).toISOString();
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('a aula conta no dia em que foi feita, e o mesmo envio repetido não conta de novo', async () => {
    const ana = await entrar('ana');
    const corpo = { nota: 80, envioId: randomUUID(), feitoEm: haDias(2) };
    const enviar = async (c: object) => (await pedir(ana, 'POST', '/aulas/baixo-1-1/resultado', c)).json();
    expect(await enviar(corpo)).toMatchObject({ melhorNota: 80, tentativas: 1, concluida: true });
    const contados = await minutosEm(ana, somarDias(hoje, -2));
    expect(contados).toBeGreaterThan(0);
    expect(await enviar(corpo)).toMatchObject({ melhorNota: 80, tentativas: 1 });
    expect([await minutosEm(ana, somarDias(hoje, -2)), await minutosEm(ana, hoje)]).toEqual([contados, 0]);
    expect(await enviar({ ...corpo, envioId: randomUUID() })).toMatchObject({ tentativas: 2 });
    expect((await pedir(ana, 'POST', '/aulas/baixo-1-1/resultado', { nota: 80, envioId: 'x' })).statusCode).toBe(400);
  });

  it('o código de envio é de cada pessoa', async () => {
    const [ana, bia] = [await entrar('ana2'), await entrar('bia')];
    const corpo = { nota: 80, envioId: randomUUID() };
    for (const t of [ana, bia]) expect((await pedir(t, 'POST', '/aulas/baixo-1-1/resultado', corpo)).json()).toMatchObject({ tentativas: 1 });
  });

  it('o mesmo vale para treino rápido e troca de acordes', async () => {
    const caio = await entrar('caio');
    const livre = { tipo: 'graus', nota: 60, envioId: randomUUID(), feitoEm: haDias(1) };
    for (const _ of [1, 2]) expect((await pedir(caio, 'POST', '/praticas-livres', livre)).statusCode).toBe(201);
    const trocas = { de: 'G', para: 'D', trocas: 12, envioId: randomUUID(), feitoEm: haDias(1) };
    for (const _ of [1, 2]) expect((await pedir(caio, 'POST', '/trocas-de-acordes', trocas)).json()).toMatchObject({ nota: 40, recorde: 12, bateuRecorde: false });
    const { itens } = TreinosRapidos.parse((await pedir(caio, 'GET', '/praticas-livres')).json());
    expect(itens.filter((i) => i.vezes).map((i) => [i.tipo, i.vezes, i.ultima!.dia])).toEqual([['trocas', 1, somarDias(hoje, -1)], ['graus', 1, somarDias(hoje, -1)]]);
    const par = (await pedir(caio, 'GET', '/trocas-de-acordes')).json().itens.find((p: { recorde: number | null }) => p.recorde !== null);
    expect(par).toMatchObject({ recorde: 12, vezes: 1 });
  });

  it('e para o treino da música, que devolve o já guardado', async () => {
    const lider = await entrar('lider');
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: 'Igreja do Envio' })).json().id;
    const musica = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Atrasada', origemDeclarada: 'teste' })).json().id;
    const url = `/igrejas/${igreja}/musicas/${musica}/treinos`;
    const corpo = { instrumento: 'baixo', inteira: false, nota: 75, bpm: 80, envioId: randomUUID(), feitoEm: haDias(3) };
    const [um, dois] = [(await pedir(lider, 'POST', url, corpo)).json(), (await pedir(lider, 'POST', url, corpo)).json()];
    expect(um.feitoEm).toBe(corpo.feitoEm);
    expect(dois).toEqual(um);
    expect((await pedir(lider, 'GET', url)).json().itens).toHaveLength(1);
    expect(await minutosEm(lider, somarDias(hoje, -3))).toBe(5);
  });
});
