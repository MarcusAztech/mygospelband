import { randomUUID } from 'node:crypto';
import { categoriaDoPush, nomeDoAparelho } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { cargaDoAviso, type AvisoReservado } from '../src/servicos/avisos.js';
import { avisarPorPush, EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('notificação no aparelho', () => {
  it('põe cada notificação num grupo pela etiqueta; o teste sempre chega', () => {
    expect(categoriaDoPush('teste')).toBeNull();
    expect(categoriaDoPush(undefined)).toBeNull();
    expect(categoriaDoPush('escala-x')).toBe('escala');
    expect(categoriaDoPush('retorno-x')).toBe('escala');
    expect(categoriaDoPush('conversa-x')).toBe('conversa');
    expect(categoriaDoPush('recusou-x')).toBe('lideranca');
    expect(categoriaDoPush('fixa-fora-x')).toBe('lideranca');
    expect(categoriaDoPush('fixa-x')).toBe('escala');
    expect(categoriaDoPush('lembrete-pratica')).toBe('estudo');
  });
  it('dá nome ao aparelho pelo navegador', () => {
    expect(nomeDoAparelho('Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')).toBe('Chrome no Android');
    expect(nomeDoAparelho('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')).toBe('Safari no iPhone');
    expect(nomeDoAparelho('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0')).toBe('Edge no Windows');
  });

  it('resume o aviso da escala em título e uma linha', () => {
    const a = {
      aviso_id: 'a', tipo: 'escalado', escala_id: 'e1', usuario_id: 'u', email: 'x@y', nome: 'Ana', igreja: 'Cen', ministerio: null,
      culto_id: 'c1', data: '2026-12-27T22:00:00Z', local: null, funcao: 'Baixo', quem: 'Ana', tipo_evento: 'culto', chegada_min: 60,
    } satisfies AvisoReservado;
    expect(cargaDoAviso(a)).toMatchObject({ titulo: 'Você está na escala', url: '/', etiqueta: 'escala-e1' });
    expect(cargaDoAviso(a).corpo).toMatch(/^Baixo no culto, domingo, 27 de dezembro/);
    expect(cargaDoAviso(a).acoes).toBeUndefined();
    const acoes = cargaDoAviso(a, 'segredo-de-teste').acoes!;
    expect(acoes.map((x) => [x.acao, x.titulo])).toEqual([['confirmado', 'Vou estar lá'], ['recusado', 'Não posso']]);
    expect(acoes[0]!.url).toMatch(/^\/v1\/avisos\/escala\/e1\?t=.+&r=confirmado$/);
    expect(cargaDoAviso({ ...a, tipo: 'lembrete' }, 'segredo-de-teste').acoes).toBeUndefined();
    expect(cargaDoAviso({ ...a, tipo: 'lembrete' })).toMatchObject({ titulo: 'Amanhã tem culto' });
    expect(cargaDoAviso({ ...a, tipo: 'lembrete' }).corpo).toContain('Chegar às 18:00');
    expect(cargaDoAviso({ ...a, tipo: 'recusou', quem: 'Rui' })).toMatchObject({ titulo: 'Rui não pode tocar', url: '/culto/c1' });
    expect(cargaDoAviso({ ...a, tipo: 'recusou', quem: 'Rui' }).corpo).toMatch(/Toque para achar substituto\.$/);
    expect(cargaDoAviso({ ...a, tipo: 'recusou', quem: 'Rui', substitutos: ['Bia Souza', 'Caio'] }).corpo).toMatch(/\. Quem pode: Bia, Caio\.$/);
  });
});

describe.skipIf(!temBanco)('aparelhos com notificação', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const inscricao = (n: string) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${rodada}-${n}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
  let ana: string; let bia: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    [ana, bia] = [await logar(app, enviador, `push-ana-${rodada}@exemplo.com`), await logar(app, enviador, `push-bia-${rodada}@exemplo.com`)];
  });
  afterAll(async () => { await fechar?.(); });

  it('entrega a chave pública, sempre a mesma', async () => {
    const a = (await pedir(ana, 'GET', '/push/chave')).json().chave;
    expect(a).toMatch(/^[A-Za-z0-9_-]{80,}$/);
    expect((await pedir(bia, 'GET', '/push/chave')).json().chave).toBe(a);
  });

  it('liga, lista, testa e desliga; cada um vê só os seus', async () => {
    expect((await pedir(ana, 'POST', '/eu/push', { ...inscricao('1'), endpoint: 'http://inseguro.com/x' })).statusCode).toBe(400);
    const r = await pedir(ana, 'POST', '/eu/push', inscricao('1'));
    expect(r.statusCode).toBe(201);
    const lista = (await pedir(ana, 'GET', '/eu/push')).json().itens;
    expect(lista).toEqual([expect.objectContaining({ id: r.json().id, aparelho: 'Chrome no Android' })]);
    expect((await pedir(bia, 'GET', '/eu/push')).json().itens).toEqual([]);
    expect((await pedir(bia, 'DELETE', `/eu/push/${r.json().id}`)).statusCode).toBe(404);

    push.enviados = [];
    expect((await pedir(ana, 'POST', '/eu/push/teste')).json()).toEqual({ enviados: 1 });
    expect(push.enviados[0]).toMatchObject({ endpoint: inscricao('1').endpoint, carga: { titulo: 'Notificações ligadas' } });

    expect((await pedir(ana, 'DELETE', `/eu/push/${r.json().id}`)).statusCode).toBe(204);
    expect((await pedir(ana, 'GET', '/eu/push')).json().itens).toEqual([]);
  });

  it('o mesmo navegador entrando com outra conta passa a ser dela', async () => {
    await pedir(ana, 'POST', '/eu/push', inscricao('2'));
    await pedir(bia, 'POST', '/eu/push', inscricao('2'));
    expect((await pedir(ana, 'GET', '/eu/push')).json().itens).toEqual([]);
    expect((await pedir(bia, 'GET', '/eu/push')).json().itens).toHaveLength(1);
  });

  it('aparelho que sumiu é apagado no primeiro envio', async () => {
    await pedir(ana, 'POST', '/eu/push', inscricao('3'));
    push.sumidos.add(inscricao('3').endpoint);
    expect((await pedir(ana, 'POST', '/eu/push/teste')).json()).toEqual({ enviados: 0 });
    expect((await pedir(ana, 'GET', '/eu/push')).json().itens).toEqual([]);
  });

  it('quem silencia um grupo deixa de receber só esse grupo, em todos os aparelhos', async () => {
    expect((await pedir(bia, 'GET', '/eu/push/preferencias')).json()).toEqual({ silenciados: [] });
    expect((await pedir(bia, 'PUT', '/eu/push/preferencias', { silenciados: ['outra'] })).statusCode).toBe(400);
    expect((await pedir(bia, 'PUT', '/eu/push/preferencias', { silenciados: ['conversa', 'estudo', 'conversa'] })).json())
      .toEqual({ silenciados: ['conversa', 'estudo'] });
    expect((await pedir(bia, 'GET', '/eu/push/preferencias')).json()).toEqual({ silenciados: ['conversa', 'estudo'] });
    const biaId = (await pedir(bia, 'GET', '/eu')).json().usuario.id as string;
    const b = criarBanco(URL_APP!);
    try {
      push.enviados = [];
      expect(await avisarPorPush(b.banco, push, [biaId], { titulo: 'Oi', corpo: 'x', url: '/', etiqueta: 'conversa-1' })).toBe(0);
      expect(await avisarPorPush(b.banco, push, [biaId], { titulo: 'Escala', corpo: 'x', url: '/', etiqueta: 'escala-1' })).toBe(1);
      expect(await avisarPorPush(b.banco, push, [biaId], { titulo: 'Teste', corpo: 'x', url: '/', etiqueta: 'teste' })).toBe(1);
      expect(push.enviados.map((e) => e.carga.titulo)).toEqual(['Escala', 'Teste']);
    } finally { await b.pool.end(); }
    expect((await pedir(bia, 'PUT', '/eu/push/preferencias', { silenciados: [] })).json()).toEqual({ silenciados: [] });
  });

  it('o repertório pronto chega no aparelho de quem está na escala', async () => {
    await pedir(bia, 'POST', '/eu/push', inscricao('4'));
    const igreja = (await pedir(ana, 'POST', '/igrejas', { nome: `Push ${rodada}` })).json().id;
    const { codigo } = (await pedir(ana, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(bia, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(ana, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idBia = (await pedir(bia, 'GET', '/eu')).json().usuario.id;
    const culto = (await pedir(ana, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString() })).json().id;
    await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membros.find((m) => m.usuarioId === idBia)!.id, funcao: 'Voz' });
    const m = (await pedir(ana, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Canção do Push', origemDeclarada: 'Composição', versao: { nome: 'Ao vivo', tom: 'C' } })).json();
    await pedir(ana, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId: m.id, versaoId: m.versoes[0].id }] });
    push.enviados = [];
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/repertorio/avisar`)).statusCode).toBe(200);
    await new Promise((ok) => setTimeout(ok, 100));
    expect(push.enviados).toContainEqual(expect.objectContaining({ endpoint: inscricao('4').endpoint, carga: expect.objectContaining({ titulo: 'Repertório pronto', url: `/ensaio/${culto}?igrejaId=${igreja}` }) }));
    // Os dois aparelhos da Bia (o 2 veio da Ana) e nenhum da Ana, que mandou avisar.
    expect(push.enviados.map((e) => e.endpoint).sort()).toEqual([inscricao('2').endpoint, inscricao('4').endpoint]);
  });
});
