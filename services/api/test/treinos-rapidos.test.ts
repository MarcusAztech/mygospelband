import { randomUUID } from 'node:crypto';
import { EvolucaoDosTreinos, TreinosRapidos } from '@mgb/contratos';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { diaLocal, somarDias } from '../src/conteudo/dia.js';
import { comContexto, criarBanco, type Banco } from '../src/db/cliente.js';
import { praticas } from '../src/db/esquema/index.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

describe.skipIf(!temBanco)('treinos rápidos', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const ver = async (token: string) => TreinosRapidos.parse((await pedir(token, 'GET', '/praticas-livres')).json());
  beforeAll(async () => {
    await prepararCenario();
    const c = criarBanco(URL_APP!);
    banco = c.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await c.pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('mostra nível, última nota e vezes de cada um, só da própria pessoa, e sugere o mais parado', async () => {
    expect((await app.inject({ url: '/v1/praticas-livres' })).statusCode).toBe(401);
    const [ana, bia] = await Promise.all(['a', 'b'].map((x) => logar(app, enviador, `rapidos-${x}-${randomUUID().slice(0, 8)}@exemplo.com`)));
    const nada = await ver(ana!);
    expect(nada.itens.map((i) => [i.tipo, i.nivel, i.ultima, i.vezes])).toEqual([
      ['ouvido', 1, null, 0], ['intervalos', 1, null, 0], ['tonica', 1, null, 0], ['cifra', 1, null, 0], ['frases', 1, null, 0], ['ritmo', 1, null, 0], ['eco', 1, null, 0], ['pulso', 1, null, 0], ['puxar', 1, null, 0], ['compasso', 1, null, 0], ['leitura', 1, null, 0], ['tom', 1, null, 0], ['escalas', null, null, 0], ['batidas', null, null, 0], ['trocas', null, null, 0], ['dedilhado', null, null, 0], ['inversoes', null, null, 0], ['ligar', null, null, 0], ['decorar', 1, null, 0], ['graus', null, null, 0], ['vozes', null, null, 0], ['numeros', 1, null, 0], ['aquecer', null, null, 0], ['palavras', 1, null, 0],
    ]);
    expect(nada.sugestao).toBe('ouvido');

    const fazer = async (tipo: string, nota: number, nivel?: number) => expect((await pedir(ana!, 'POST', '/praticas-livres', { tipo, nota, ...(nivel ? { nivel } : {}) })).statusCode).toBe(201);
    await fazer('ouvido', 60, 1); await fazer('ouvido', 90, 1); await fazer('ouvido', 85, 1);
    await fazer('ritmo', 40, 3);
    const hoje = diaLocal(new Date());
    const depois = await ver(ana!);
    const de = (r: TreinosRapidos, tipo: string) => r.itens.find((i) => i.tipo === tipo)!;
    expect(de(depois, 'ouvido')).toEqual({ tipo: 'ouvido', minutos: 5, paraMim: true, nivel: 2, ultima: { nota: 85, dia: hoje }, vezes: 3 });
    expect(de(depois, 'ritmo')).toMatchObject({ nivel: 3, ultima: { nota: 40 }, vezes: 1 });
    // Os que nunca foram feitos vêm antes.
    expect(depois.sugestao).toBe('intervalos');

    for (const t of ['intervalos', 'tonica', 'cifra', 'frases', 'eco', 'pulso', 'puxar', 'compasso', 'leitura', 'tom', 'escalas', 'batidas', 'trocas', 'dedilhado', 'inversoes', 'ligar', 'decorar', 'graus', 'vozes', 'numeros', 'aquecer', 'palavras']) await fazer(t, 70);
    expect((await ver(ana!)).sugestao).toBeNull();
    // O mais parado é o de dias atrás.
    const { id } = (await pedir(ana!, 'GET', '/eu')).json().usuario;
    for (const [aulaId, dias] of [['ritmo-3', 2], ['graus', 5]] as const) {
      await comContexto(banco, { usuarioId: id }, (tx) => tx.update(praticas).set({ dia: somarDias(hoje, -dias) }).where(and(eq(praticas.usuarioId, id), eq(praticas.aulaId, aulaId))));
    }
    expect((await ver(ana!)).sugestao).toBe('graus');
    // Na manhã seguinte, o que ficou fraco vem primeiro, com o porquê.
    await comContexto(banco, { usuarioId: id }, (tx) => tx.update(praticas).set({ dia: somarDias(hoje, -1) }).where(and(eq(praticas.usuarioId, id), eq(praticas.dia, hoje))));
    expect(await ver(ana!)).toMatchObject({ sugestao: 'ritmo', motivoDaSugestao: 'Ficou abaixo de 70 da última vez. Retome antes de um novo.' });
    expect((await ver(bia!)).itens.every((i) => i.vezes === 0)).toBe(true);
  });

  it('o primeiro do dia ataca o que mais escapa nas aulas', async () => {
    const token = await logar(app, enviador, `rapidos-e-${randomUUID().slice(0, 8)}@exemplo.com`);
    const avaliacoes = Array.from({ length: 5 }, () => ({ tipo: 'batida', nota: 60, entrada: 'tela', confianca: 'alta', contestada: null }));
    expect((await pedir(token, 'POST', '/aulas/violao-1-2/resultado', { nota: 70, avaliacoes })).statusCode).toBe(200);
    expect(await ver(token)).toMatchObject({ sugestao: 'pulso', motivoDaSugestao: 'Tocar no tempo é o que mais escapa nas suas aulas e músicas.' });
  });

  it('sugere só o que serve para o instrumento, dito na igreja ou no nivelamento, sem esconder o resto', async () => {
    const entrar = () => logar(app, enviador, `rapidos-i-${randomUUID().slice(0, 8)}@exemplo.com`);
    const deFora = (r: TreinosRapidos) => r.itens.filter((i) => !i.paraMim).map((i) => i.tipo);
    const [bruno, caio] = [await entrar(), await entrar()];
    expect(deFora(await ver(bruno))).toEqual([]);

    const { id } = (await pedir(bruno, 'POST', '/igrejas', { nome: 'Igreja dos Treinos' })).json();
    const tocar = async (instrumentos: string[]) => expect((await pedir(bruno, 'PUT', `/igrejas/${id}/eu/instrumentos`, { instrumentos })).statusCode).toBe(200);
    await tocar(['bateria']);
    expect(deFora(await ver(bruno))).toEqual(['intervalos', 'tonica', 'cifra', 'frases', 'leitura', 'tom', 'escalas', 'trocas', 'dedilhado', 'inversoes', 'ligar', 'decorar', 'graus', 'vozes', 'numeros', 'aquecer']);
    for (const tipo of ['ouvido', 'ritmo', 'eco']) await pedir(bruno, 'POST', '/praticas-livres', { tipo, nota: 80 });
    expect((await ver(bruno)).sugestao).toBe('pulso');
    for (const tipo of ['pulso', 'puxar', 'compasso', 'batidas', 'palavras']) await pedir(bruno, 'POST', '/praticas-livres', { tipo, nota: 80 });
    // Fez hoje tudo o que é dele: o resto fica na lista, mas não vira sugestão.
    expect(await ver(bruno)).toMatchObject({ sugestao: null });
    expect((await ver(bruno)).itens).toHaveLength(24);

    await tocar(['bateria', 'violao']);
    expect(deFora(await ver(bruno))).toEqual(['inversoes', 'ligar', 'vozes', 'numeros', 'aquecer']);
    // Só "outro" não diz nada sobre o que serve.
    await tocar(['outro']);
    expect(deFora(await ver(bruno))).toEqual([]);

    expect((await pedir(caio, 'POST', '/nivelamentos', { instrumento: 'voz', experiencia: 'nunca', leCifra: false, tocaNoCulto: false })).statusCode).toBe(201);
    expect(deFora(await ver(caio))).toEqual(['escalas', 'batidas', 'trocas', 'dedilhado', 'inversoes', 'ligar', 'decorar']);
  });

  it('guarda a evolução: as últimas dez de cada treino feito, da mais antiga para a mais nova, com o nível', async () => {
    expect((await app.inject({ url: '/v1/praticas-livres/evolucao' })).statusCode).toBe(401);
    const [duda, eva] = await Promise.all(['d', 'e'].map((x) => logar(app, enviador, `rapidos-ev-${x}-${randomUUID().slice(0, 8)}@exemplo.com`)));
    const evolucao = async (t: string) => EvolucaoDosTreinos.parse((await pedir(t, 'GET', '/praticas-livres/evolucao')).json()).itens;
    expect(await evolucao(duda!)).toEqual([]);
    for (let i = 0; i < 12; i++) await pedir(duda!, 'POST', '/praticas-livres', { tipo: 'tom', nota: 50 + i, nivel: i < 8 ? 1 : 2 });
    await pedir(duda!, 'POST', '/praticas-livres', { tipo: 'graus', nota: 90 });
    const hoje = diaLocal(new Date());
    const itens = await evolucao(duda!);
    expect(itens.map((i) => i.tipo)).toEqual(['tom', 'graus']);
    expect(itens[0]!.feitas.map((f) => f.nota)).toEqual([52, 53, 54, 55, 56, 57, 58, 59, 60, 61]);
    expect(itens[0]!.feitas.map((f) => f.nivel)).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 2, 2]);
    expect(itens[1]!.feitas).toEqual([{ nota: 90, dia: hoje, nivel: null }]);
    expect(await evolucao(eva!)).toEqual([]);
  });
});
