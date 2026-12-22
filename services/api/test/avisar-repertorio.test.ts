import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('avisar a banda do repertório', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let igreja: string; let culto: string;
  const avisar = (token: string) => pedir(token, 'POST', `/igrejas/${igreja}/cultos/${culto}/repertorio/avisar`);

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    [lider, ana, bia] = [await logar(app, enviador, `ar-lider-${rodada}@exemplo.com`), await logar(app, enviador, `ar-ana-${rodada}@exemplo.com`), await logar(app, enviador, `ar-bia-${rodada}@exemplo.com`)];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Avisar ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 4 * 86_400_000).toISOString() })).json().id;
    const escalar = (corpo: object) => pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, corpo);
    await escalar({ membroId: await membro(lider), funcao: 'Violão' });
    await escalar({ membroId: await membro(ana), funcao: 'Voz' });
    await escalar({ membroId: await membro(ana), funcao: 'Teclado' });
    const r = (await escalar({ membroId: await membro(bia), funcao: 'Baixo' })).json();
    await escalar({ convidado: { nome: 'Zé de fora' }, funcao: 'Bateria' });
    await pedir(bia, 'POST', `/igrejas/${igreja}/escalas/${r.escala.find((e: { funcao: string }) => e.funcao === 'Baixo').id}/confirmacao`, { confirmacao: 'recusado' });
  });
  afterAll(async () => { await fechar?.(); });

  it('sem repertório não avisa ninguém', async () => {
    expect((await avisar(lider)).statusCode).toBe(422);
  });

  it('um e-mail por pessoa da escala, sem quem recusou nem quem mandou; repetir logo em seguida não manda', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, {
      titulo: 'Canção Pronta', origemDeclarada: 'Composição', versao: { nome: 'Ao vivo', tom: 'G', links: ['https://youtu.be/abc'] },
    })).json();
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId: m.id, versaoId: m.versoes[0].id }] });
    expect((await avisar(ana)).statusCode).toBe(403);
    enviador.mensagens = [];
    const r = await avisar(lider);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ avisados: 1, semEmail: ['Zé de fora'] });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(enviador.mensagens.map((x) => x.para)).toEqual([`ar-ana-${rodada}@exemplo.com`]);
    expect(enviador.mensagens[0]!.assunto).toMatch(/^Repertório do culto: /);
    expect(enviador.mensagens[0]!.texto).toContain('1. Canção Pronta (G)\n    Ao vivo\n    ▶ https://youtu.be/abc');
    expect(enviador.mensagens[0]!.texto).toContain('/v1/avisos/parar?u=');
    expect((await avisar(lider)).statusCode).toBe(429);
    const h = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens as { frase: string }[];
    expect(h.some((i) => i.frase.startsWith('avisou 1 pessoa do repertório de'))).toBe(true);
  });
});
