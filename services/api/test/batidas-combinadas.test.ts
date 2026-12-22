import { randomUUID } from 'node:crypto';
import { BatidasCombinadas, Treino } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { comContexto, criarBanco, type Banco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

describe.skipIf(!temBanco)('batida combinada pela liderança', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string; let ana: string; let fora: string; let anaId: string;
  let igreja: string; let outra: string; let culto: string; let musica: string; let repetida: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const url = (m = musica, i = igreja) => `/igrejas/${i}/musicas/${m}/batidas`;
  const combinar = (token: string, instrumento: string, batidaId: string | null, onde = url()) => pedir(token, 'PUT', onde, { instrumento, batidaId });
  const lista = async (token: string, m = musica) => BatidasCombinadas.parse((await pedir(token, 'GET', url(m))).json()).itens.map((i) => [i.instrumento, i.batida.id]);
  const treino = async (token: string, instrumento: string, batida?: string) =>
    Treino.parse((await pedir(token, 'GET', `/igrejas/${igreja}/cultos/${culto}/musicas/${musica}/treino?instrumento=${instrumento}${batida ? `&batida=${batida}` : ''}`)).json());

  beforeAll(async () => {
    await prepararCenario();
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `bc-${n}-${rodada}@exemplo.com`);
    [lider, ana, fora] = [await conta('lider'), await conta('ana'), await conta('fora')];
    anaId = (await pedir(ana, 'GET', '/eu')).json().usuario.id;
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Combina ${rodada}` })).json().id;
    outra = (await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(ana, 'POST', '/convites/aceitar', { codigo });
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 86_400_000).toISOString() })).json().id;
    const nova = async (titulo: string) => (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste',
      versao: { nome: 'Ao vivo', tom: 'G', bpm: 72, compasso: '6/8', mapa: [{ parte: 'Refrão', vezes: 1, compassos: 4 }] } })).json().id as string;
    musica = await nova('Canção C');
    repetida = await nova('Canção C de novo');
    const v = (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas`)).json().itens.find((m: { id: string }) => m.id === musica).versoes[0].id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId: musica, versaoId: v }] })).statusCode).toBe(200);
  });
  afterAll(async () => { await fechar?.(); });

  it('só a liderança combina, só batida que existe para o instrumento e só música que a igreja vê', async () => {
    expect((await combinar(ana, 'bateria', 'bateria-seis-passagem')).statusCode).toBe(403);
    expect((await combinar(fora, 'bateria', 'bateria-seis-passagem')).statusCode).toBe(404);
    expect((await combinar(fora, 'bateria', 'bateria-seis-passagem', url(musica, outra))).statusCode).toBe(404);
    expect((await combinar(lider, 'bateria', 'nao-existe')).statusCode).toBe(422);
    expect((await combinar(lider, 'violao', 'bateria-seis-passagem')).statusCode).toBe(422);
    expect((await combinar(lider, 'harpa', 'bateria-seis-passagem')).statusCode).toBe(400);
    expect((await pedir(fora, 'GET', url())).statusCode).toBe(404);
    expect(await lista(ana)).toEqual([]);
  });

  it('vale no treino de todos, e cada um ainda pode usar outra ou a comum', async () => {
    const r = await combinar(lider, 'bateria', 'bateria-seis-passagem');
    expect(r.statusCode).toBe(200);
    expect(BatidasCombinadas.parse(r.json()).itens).toEqual([{ instrumento: 'bateria', batida: { id: 'bateria-seis-passagem', nome: 'Seis com bumbo no 6' } }]);
    expect(await lista(ana)).toEqual([['bateria', 'bateria-seis-passagem']]);
    const daBanda = { id: 'bateria-seis-passagem', nome: 'Seis com bumbo no 6' };
    expect(await treino(ana, 'bateria')).toMatchObject({ batida: daBanda, batidaDaIgreja: daBanda, avisos: [] });
    expect(await treino(ana, 'bateria', 'comum')).toMatchObject({ batida: null, batidaDaIgreja: daBanda, avisos: [] });
    const fala = (x: Treino) => x.exercicios.map((e) => e.instrucao).join(' ');
    expect(fala(await treino(ana, 'bateria'))).toContain('Seis com bumbo no 6, a levada combinada com a banda.');
    expect(fala(await treino(ana, 'bateria', 'bateria-seis-passagem'))).toContain('a levada combinada com a banda.');
    expect(await treino(ana, 'violao')).toMatchObject({ batida: null, batidaDaIgreja: null });
    expect(await treino(ana, 'voz')).toMatchObject({ batida: null, batidaDaIgreja: null });
  });

  it('avisa quando a combinada não serve mais para a música', async () => {
    await combinar(lider, 'bateria', 'bateria-prato');
    const t = await treino(ana, 'bateria');
    expect(t).toMatchObject({ batida: null, batidaDaIgreja: null });
    expect(t.avisos.join(' ')).toContain('liderança combinou');
    expect((await treino(ana, 'bateria', 'bateria-seis-passagem')).avisos).toEqual([]);
  });

  it('troca no lugar, desfaz e conta no histórico', async () => {
    await combinar(lider, 'bateria', 'bateria-seis-passagem');
    expect(await lista(lider)).toEqual([['bateria', 'bateria-seis-passagem']]);
    expect((await combinar(lider, 'bateria', null)).json()).toEqual({ itens: [] });
    const frases = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(frases).toContain('combinou a levada “Seis com bumbo no 6” para a música “Canção C”');
    expect(frases).toContain('voltou à levada comum na música “Canção C”');
  });

  it('o banco também recusa quem não é da liderança', async () => {
    await expect(comContexto(banco, { usuarioId: anaId, igrejaId: igreja }, (tx) => tx.execute(
      sql`insert into batidas_combinadas (igreja_id, musica_id, instrumento, batida_id) values (${igreja}, ${musica}, 'baixo', 'x')`))).rejects.toMatchObject({ cause: { message: expect.stringContaining('row-level security') } });
  });

  it('ao juntar músicas repetidas, a batida combinada vai junto e a da que fica vale mais', async () => {
    await combinar(lider, 'bateria', 'bateria-seis-passagem');
    await combinar(lider, 'bateria', 'bateria-prato', url(repetida));
    await combinar(lider, 'violao', 'mao-louvor', url(repetida));
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${musica}/juntar`, { repetidaId: repetida })).statusCode).toBeLessThan(300);
    expect(await lista(lider)).toEqual([['bateria', 'bateria-seis-passagem'], ['violao', 'mao-louvor']]);
  });
});
