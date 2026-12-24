import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InstrumentoEnsino } from '@mgb/contratos';
import { criarApp } from '../src/app.js';
import { montarMusica, montarTreino } from '../src/conteudo/treino.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { traduzirFrase, traduzirTreino } from '../src/idioma/index.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

/** O que só existe em português: se aparecer na resposta em inglês, falta tradução. */
const PORTUGUES = /[ãõç]|(?<![\p{L}])(não|você|uma|pelo|três|música)(?![\p{L}])/iu;
function emPortugues(valor: unknown, campo = '', achadas: string[] = []): string[] {
  if (typeof valor === 'string') {
    if (!['id', 'termoId', 'silabas'].includes(campo) && PORTUGUES.test(valor)) achadas.push(valor);
  } else if (Array.isArray(valor)) valor.forEach((v) => emPortugues(v, campo, achadas));
  else if (valor && typeof valor === 'object') Object.entries(valor).forEach(([k, v]) => emPortugues(v, k, achadas));
  return achadas;
}

describe('idioma dos treinos', () => {
  it('troca a parte que muda, sem mexer no nome da música', () => {
    expect(traduzirFrase('Para "Grande é o Senhor", no culto em 3 dias. Esta música é em 6/8.', 1))
      .toBe('For "Grande é o Senhor", at the service in 3 days. This song is in 6/8.');
    expect(traduzirFrase('Era um meio tom: de Dó a Ré. É a mesma nota em outra altura.', 0))
      .toBe('Era un medio tono: de Do a Re. Es la misma nota en otra altura.');
  });

  it('o treino de uma música sai todo traduzido', () => {
    const dados = { tom: 'G', bpm: 72, compasso: '4/4' as const, cifra: ['G', 'D/F#', 'Em7', 'C'] };
    const mapa = [{ parte: 'Verso', vezes: 2, compassos: 4 }] as never;
    for (const instrumento of InstrumentoEnsino.options) {
      for (const d of [dados, { ...dados, cifra: null, bpm: null, compasso: null }, { ...dados, tom: null }]) {
        const treino = [montarTreino(instrumento, { ...d, batida: null }), montarMusica(instrumento, { ...d, batida: null, mapa, cifra: null })];
        expect(emPortugues(traduzirTreino(treino, 1))).toEqual([]);
      }
    }
  });
});

describe.skipIf(!temBanco)('idioma dos treinos pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let token: string;
  const enviador = new EnviadorMemoria();
  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
    token = await logar(app, enviador, `idioma-${randomUUID().slice(0, 8)}@exemplo.com`);
  });
  afterAll(async () => fechar?.());

  it('as rodadas e listas de treino saem em inglês e passam no contrato', async () => {
    const rodadas = ['ouvido', 'ritmo', 'eco', 'puxar', 'compasso', 'palavras', 'leitura', 'frases', 'intervalos', 'tonica', 'decorar', 'numeros', 'cifra', 'tom', 'inversoes', 'ligar-acordes']
      .flatMap((r) => [1, 2, 3].map((n) => `${r}/rodada?nivel=${n}`));
    const listas = ['treino-do-dia', 'conquistas', 'graus?tom=C', 'batidas', 'batidas?instrumento=bateria', 'escalas', 'trocas-de-acordes', 'dedilhado', 'aquecimento?voz=grave', 'vozes', 'pulso'];
    for (const url of [...listas, ...rodadas]) {
      const res = await app.inject({ url: `/v1/${url}`, headers: { authorization: `Bearer ${token}`, 'accept-language': 'en-US' } });
      expect([url, res.statusCode, emPortugues(res.json())]).toEqual([url, 200, []]);
    }
  });
});
