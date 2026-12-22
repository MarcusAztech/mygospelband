import { randomUUID } from 'node:crypto';
import { AulasDoCulto } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('aulas que o repertório do culto pede', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let fora: string;
  let igreja: string; let culto: string; let url: string;
  const membro: Record<string, string> = {};
  const ver = async () => AulasDoCulto.parse((await pedir(lider, 'GET', url)).json());
  const escalar = async (corpo: object) => expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, corpo)).statusCode).toBe(201);

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `rep-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, fora] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('fora')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Pede ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    for (const [nome, t] of Object.entries({ ana, bia })) {
      const usuarioId = (await pedir(t, 'GET', '/eu')).json().usuario.id;
      membro[nome] = membros.find((m) => m.usuarioId === usuarioId)!.id;
    }
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString() })).json().id;
    url = `/igrejas/${igreja}/cultos/${culto}/aulas`;
    const criar = async (titulo: string, versao: object, cifra?: string) => {
      const musicaId = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json().id as string;
      const versaoId = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${musicaId}/versoes`, { nome: 'Do culto', ...versao })).json().versoes[0].id as string;
      if (cifra) {
        expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${musicaId}/versoes/${versaoId}/letra`,
          { conteudo: `[Refrão]\n${cifra}\npalavra-da-letra`, tom: 'G', origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true })).statusCode).toBe(200);
      }
      return { musicaId, versaoId };
    };
    const itens = [
      await criar('Primeira', { tom: 'G', bpm: 72, compasso: '6/8' }, 'G    Bm   Em'),
      await criar('Segunda', { tom: 'G', bpm: 72, compasso: '4/4' }, 'G    Bm   D/F#'),
      await criar('Terceira', { tom: 'G', bpm: 72, compasso: '6/8' }),
    ];
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens })).statusCode).toBe(200);
  });
  afterAll(async () => { await fechar?.(); });

  it('é só da liderança da igreja, e o culto tem de ser dela', async () => {
    expect((await app.inject({ url: `/v1${url}` })).statusCode).toBe(401);
    expect((await pedir(ana, 'GET', url)).statusCode).toBe(403);
    expect((await pedir(fora, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${randomUUID()}/aulas`)).statusCode).toBe(404);
  });

  it('sem ninguém na escala não há a quem indicar', async () => {
    expect(await ver()).toEqual({ itens: [], semCifra: ['Terceira'] });
  });

  it('junta por aula o que as músicas pedem de quem está na escala, sem o básico, com a mais pedida primeiro', async () => {
    await escalar({ membroId: membro.ana, funcao: 'Violão' });
    await escalar({ membroId: membro.bia, funcao: 'Bateria' });
    await escalar({ membroId: membro.bia, funcao: 'Som' });
    await escalar({ convidado: { nome: 'De fora' }, funcao: 'Violão' });
    const { itens } = await ver();
    expect(itens.map((i) => [i.instrumento, i.aulaId, i.musicas.map((m) => m.titulo)])).toEqual([
      ['violao', 'violao-3-4', ['Primeira', 'Terceira']], ['violao', 'violao-4-1', ['Primeira', 'Segunda']], ['violao', 'violao-4-2', ['Segunda']],
      ['bateria', 'bateria-3-4', ['Primeira', 'Terceira']],
    ]);
    expect(itens[1]!.musicas[0]!.motivo).toBe('Esta música tem Bm.');
    expect(itens[1]!.pessoas).toEqual([{ membroId: membro.ana, nome: expect.any(String), situacao: null }]);
  });

  it('mostra o que já foi indicado e o que foi feito depois do pedido, sem contar o que a pessoa fez por conta própria', async () => {
    const daAna = async (aulaId: string) => (await ver()).itens.find((i) => i.aulaId === aulaId)!.pessoas[0]!.situacao;
    expect((await pedir(ana, 'POST', '/aulas/violao-4-1/resultado', { nota: 95 })).statusCode).toBe(200);
    expect(await daAna('violao-4-1')).toBeNull();
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/aulas-indicadas`, { aulaId: 'violao-4-2', membroIds: [membro.ana] })).statusCode).toBe(201);
    expect(await daAna('violao-4-2')).toBe('indicada');
    await pedir(ana, 'POST', '/aulas/violao-4-2/resultado', { nota: 80 });
    expect(await daAna('violao-4-2')).toBe('feita');
    const cru = (await pedir(lider, 'GET', url)).body;
    expect(cru).not.toContain('nota');
    expect(cru).not.toContain('palavra-da-letra');
  });
});
