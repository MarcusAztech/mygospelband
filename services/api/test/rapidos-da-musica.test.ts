import { randomUUID } from 'node:crypto';
import { CantarEmVozes, ListaParesDeAcordes, RodadaInversoes, RodadaLigar, RodadaNumeros, TeoriaEmGraus, Treino, TreinoDeDedilhado } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { rapidosDaMusica } from '../src/conteudo/rapidos-da-musica.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

describe('treinos rápidos que servem a uma música', () => {
  const musica = { titulo: 'X', tom: 'G', compasso: '4/4', letra: { conteudo: 'G D Em C', tom: 'G' } };
  it('cada instrumento tem os seus', () => {
    expect(rapidosDaMusica('violao', musica)).toEqual(['trocas', 'dedilhado', 'graus']);
    expect(rapidosDaMusica('guitarra', musica)).toEqual(['trocas', 'dedilhado', 'graus']);
    expect(rapidosDaMusica('teclado', musica)).toEqual(['inversoes', 'graus']);
    expect(rapidosDaMusica('baixo', musica)).toEqual(['ligar', 'graus']);
    expect(rapidosDaMusica('voz', musica)).toEqual(['vozes', 'numeros']);
    expect(rapidosDaMusica('bateria', musica)).toEqual([]);
  });
  it('sem cifra só sobra o que pede o tom; sem tom, nada', () => {
    expect(rapidosDaMusica('violao', { ...musica, letra: null })).toEqual([]);
    expect(rapidosDaMusica('voz', { ...musica, letra: null })).toEqual(['numeros']);
    expect(rapidosDaMusica('voz', { ...musica, tom: null, letra: null })).toEqual([]);
  });
  it('só oferece se os acordes desta música entram mesmo no treino', () => {
    expect(rapidosDaMusica('violao', { ...musica, letra: { conteudo: 'G G7', tom: 'G' } })).toEqual(['graus']);
    // Sol e Fá# estão a meio tom: não há o que ligar.
    expect(rapidosDaMusica('baixo', { ...musica, letra: { conteudo: 'G D/F#', tom: 'G' } })).toEqual(['graus']);
  });
});

describe.skipIf(!temBanco)('treino rápido começa pela música pedida', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('mesmo longe no calendário, no tom daquele culto, e só para quem é da igreja', async () => {
    const [lider, fora] = await Promise.all(['lider', 'fora'].map((x) => logar(app, enviador, `rapida-${x}-${rodada}@exemplo.com`)));
    const igreja = (await pedir(lider!, 'POST', '/igrejas', { nome: `Rápida ${rodada}` })).json().id;
    const criar = async (titulo: string) => {
      const musicaId = (await pedir(lider!, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json().id;
      const url = `/igrejas/${igreja}/musicas/${musicaId}/versoes`;
      const versaoId = (await pedir(lider!, 'POST', url, { nome: 'Do culto', tom: 'G' })).json().versoes[0].id;
      await pedir(lider!, 'PUT', `${url}/${versaoId}/letra`, { conteudo: 'G D Em C', tom: 'G', origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true });
      return { musicaId, versaoId };
    };
    const [a, b] = [await criar('Perto'), await criar('Pedida')];
    const marcar = async (dias: number, itens: object[]) => {
      const culto = (await pedir(lider!, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + dias * 86_400_000).toISOString() })).json().id;
      expect((await pedir(lider!, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens })).statusCode).toBe(200);
      return culto;
    };
    await marcar(3, [a, b]);
    const longe = await marcar(60, [{ ...b, tom: 'D' }]);
    const q = `musicaId=${b.musicaId}&cultoId=${longe}`;

    expect(TreinoDeDedilhado.parse((await pedir(lider!, 'GET', '/dedilhado')).json()).sequencias[0]!.musica).toBe('Perto');
    const ded = TreinoDeDedilhado.parse((await pedir(lider!, 'GET', `/dedilhado?${q}`)).json()).sequencias;
    expect(ded.slice(0, 2).map((s) => [s.musica, s.acordes[0]!.nome])).toEqual([['Pedida', 'D'], ['Perto', 'G']]);
    expect(RodadaInversoes.parse((await pedir(lider!, 'GET', `/inversoes/rodada?${q}`)).json()).sequencias[0]).toMatchObject({ musica: 'Pedida' });
    expect(RodadaLigar.parse((await pedir(lider!, 'GET', `/ligar-acordes/rodada?${q}`)).json()).sequencias[0]).toMatchObject({ musica: 'Pedida', tom: 'D' });
    expect(CantarEmVozes.parse((await pedir(lider!, 'GET', `/vozes?${q}`)).json())).toMatchObject({ musicaId: b.musicaId, tom: 'D' });
    const trocas = ListaParesDeAcordes.parse((await pedir(lider!, 'GET', `/trocas-de-acordes?${q}`)).json()).itens;
    expect(trocas.slice(0, 3).map((p) => [p.musica, p.de.nome, p.para.nome])).toEqual([['Pedida', 'D', 'A'], ['Pedida', 'A', 'Bm'], ['Pedida', 'Bm', 'G']]);
    const graus = TeoriaEmGraus.parse((await pedir(lider!, 'GET', `/graus?${q}`)).json());
    expect([graus.tom, graus.musicas[0]!.titulo]).toEqual(['D', 'Pedida']);
    for (const semente of [1, 2, 3, 4]) {
      expect(RodadaNumeros.parse((await pedir(lider!, 'GET', `/numeros/rodada?semente=${semente}&${q}`)).json()).frases[0]).toMatchObject({ musica: 'Pedida', tom: 'D' });
    }

    const treino = Treino.parse((await pedir(lider!, 'GET', `/igrejas/${igreja}/cultos/${longe}/musicas/${b.musicaId}/treino?instrumento=voz`)).json());
    expect(treino.rapidos).toEqual(['vozes', 'numeros']);

    const deFora = TreinoDeDedilhado.parse((await pedir(fora!, 'GET', `/dedilhado?${q}`)).json());
    expect(deFora.sequencias.every((s) => s.musica === null)).toBe(true);
    expect((await pedir(lider!, 'GET', '/dedilhado?musicaId=x')).statusCode).toBe(400);
  });
});
