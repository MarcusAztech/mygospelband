import { randomUUID } from 'node:crypto';
import { PontosDaPratica, type AvaliacaoExercicio } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { resumirPontos } from '../src/conteudo/pontos-da-pratica.js';
import { criarBanco } from '../src/db/cliente.js';
import { diaLocal } from '../src/conteudo/dia.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const av = (tipo: AvaliacaoExercicio['tipo'], nota: number, mais: Partial<AvaliacaoExercicio> = {}): AvaliacaoExercicio =>
  ({ tipo, nota, entrada: 'midi', confianca: 'alta', contestada: null, ...mais });
const vezes = (n: number, a: AvaliacaoExercicio) => Array.from({ length: n }, () => a);
const HOJE = '2026-12-23';

describe('resumo por área', () => {
  it('junta os exercícios por instrumento e área, a mais fraca primeiro, com o treino que ajuda', () => {
    expect(resumirPontos([
      { dia: '2026-12-20', instrumento: 'violao', avaliacoes: [...vezes(3, av('batida', 50)), ...vezes(5, av('cifras', 70))] },
      { dia: '2026-12-21', instrumento: 'violao', avaliacoes: [...vezes(2, av('musica', 60)), ...vezes(5, av('cordas', 95))] },
      { dia: '2026-12-21', instrumento: 'voz', avaliacoes: [...vezes(3, av('cantar', 80)), ...vezes(2, av('musica-canto', 80))] },
    ], HOJE)).toEqual([
      { instrumento: 'violao', area: 'tempo', nota: 54, exercicios: 5, antes: null, treino: 'pulso' },
      { instrumento: 'violao', area: 'acordes', nota: 70, exercicios: 5, antes: null, treino: 'trocas' },
      { instrumento: 'voz', area: 'canto', nota: 80, exercicios: 5, antes: null, treino: 'numeros' },
      { instrumento: 'violao', area: 'notas', nota: 95, exercicios: 5, antes: null, treino: null },
    ]);
  });

  it('com menos de cinco exercícios não diz nada; nota contestada, ouvida com pouca certeza e afinação não contam', () => {
    const linha = (avaliacoes: AvaliacaoExercicio[]) => resumirPontos([{ dia: HOJE, instrumento: 'baixo', avaliacoes }], HOJE);
    expect(linha(vezes(4, av('cordas', 50)))).toEqual([]);
    expect(linha([...vezes(4, av('cordas', 50)), av('cordas', 0, { contestada: 'fora_do_tempo' }), av('cordas', 0, { confianca: 'baixa' }), ...vezes(9, av('afinar', 10))])).toEqual([]);
  });

  it('compara com os 30 dias anteriores, sem misturar os dois', () => {
    const dia = (d: string, nota: number) => ({ dia: d, instrumento: 'teclado' as const, avaliacoes: vezes(5, av('acorde', nota)) });
    // 24/11 é o primeiro dos últimos 30 dias; 23/11 já é do período anterior; 24/10 ficou de fora.
    expect(resumirPontos([dia('2026-11-24', 80), dia('2026-11-23', 60), dia('2026-10-24', 0)], HOJE))
      .toEqual([{ instrumento: 'teclado', area: 'acordes', nota: 80, exercicios: 5, antes: 60, treino: 'inversoes' }]);
  });

  it('não indica treino que não existe para o instrumento', () => {
    expect(resumirPontos([{ dia: HOJE, instrumento: 'baixo', avaliacoes: vezes(5, av('cifras', 40)) }], HOJE)[0]?.treino).toBeNull();
  });
});

describe.skipIf(!temBanco)('pontos da prática pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let dono: pg.Pool;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  beforeAll(async () => {
    await prepararCenario();
    const criado = criarBanco(URL_APP!);
    dono = new pg.Pool({ connectionString: URL_DONO });
    app = await criarApp({ banco: criado.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await criado.pool.end(); await dono.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('traz só o da própria pessoa e pede login', async () => {
    const [ana, bia] = [`ana-pontos-${randomUUID().slice(0, 8)}@exemplo.com`, `bia-pontos-${randomUUID().slice(0, 8)}@exemplo.com`];
    const [tAna, tBia] = [await logar(app, enviador, ana), await logar(app, enviador, bia)];
    await dono.query(`insert into praticas (usuario_id, dia, instrumento, aula_id, nota, minutos, avaliacoes)
      select id, $2, 'bateria', 'bateria-1-1', 60, 5, $3 from usuarios where email = $1`, [ana, diaLocal(new Date()), JSON.stringify(vezes(5, av('levada', 60)))]);
    const ver = async (token: string) => PontosDaPratica.parse((await app.inject({ url: '/v1/praticas/pontos', headers: { authorization: `Bearer ${token}` } })).json());
    expect(await ver(tAna)).toEqual({ itens: [{ instrumento: 'bateria', area: 'tempo', nota: 60, exercicios: 5, antes: null, treino: 'pulso' }] });
    expect(await ver(tBia)).toEqual({ itens: [] });
    expect((await app.inject({ url: '/v1/praticas/pontos' })).statusCode).toBe(401);
  });
});
