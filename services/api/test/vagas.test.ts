import { randomUUID } from 'node:crypto';
import { vagasAbertasPara, type Culto, type Ministerio } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('vagas abertas (regra)', () => {
  const agora = new Date('2026-12-22T12:00:00Z');
  const min = { id: '00000000-0000-4000-8000-0000000000aa', nome: 'Louvor', vagas: [{ instrumento: 'voz', quantidade: 2 }, { instrumento: 'baixo', quantidade: 1 }],
    membros: [{ usuarioId: 'u', instrumentos: ['voz'] }, { usuarioId: 'livre', instrumentos: [] }] } as unknown as Ministerio;
  const culto = (id: string, data: string, escala: object[] = []) =>
    ({ id, data, tipo: 'culto', titulo: null, local: null, ministerioId: min.id, escala, repertorio: [] }) as unknown as Culto;
  const cultos = [
    culto('c1', '2026-12-27T22:00:00Z', [{ usuarioId: 'x', funcao: 'Voz', confirmacao: 'confirmado' }]),
    culto('c2', '2026-12-24T22:00:00Z', [{ usuarioId: 'u', funcao: 'Voz', confirmacao: 'pendente' }]),
    culto('c3', '2026-12-20T22:00:00Z'),
    culto('c4', '2027-03-01T22:00:00Z'),
    culto('c5', '2026-12-28T22:00:00Z', [{ usuarioId: 'a', funcao: 'Voz', confirmacao: 'confirmado' }, { usuarioId: 'b', funcao: 'Voz', confirmacao: 'confirmado' }]),
    culto('c6', '2026-12-29T22:00:00Z'),
  ];

  it('mostra só os futuros em que falta algo que eu toco', () => {
    const r = vagasAbertasPara({ cultos, ministerios: [min], usuarioId: 'u', agora, indisponivelEm: new Set(['c6']) });
    expect(r.map((v) => v.cultoId)).toEqual(['c1']);
    expect(r[0]!.faltam).toEqual([{ funcao: 'Voz', faltam: 1, possoPegar: true }, { funcao: 'Baixo', faltam: 1, possoPegar: false }]);
  });

  it('sem instrumento cadastrado pega qualquer vaga; quem é de fora do ministério não vê', () => {
    expect(vagasAbertasPara({ cultos, ministerios: [min], usuarioId: 'livre', agora }).map((v) => v.cultoId)).toEqual(['c1', 'c2', 'c5', 'c6']);
    expect(vagasAbertasPara({ cultos, ministerios: [min], usuarioId: 'zzz', agora })).toEqual([]);
  });
});

describe.skipIf(!temBanco)('pegar vaga', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let lider: string; let ana: string; let bia: string; let caio: string; let igreja: string; let culto: string; let outro: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const conta = (n: string) => logar(app, enviador, `va-${n}-${rodada}@exemplo.com`);
    [lider, ana, bia, caio] = [await conta('lider'), await conta('ana'), await conta('bia'), await conta('caio')];
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Vagas ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    for (const t of [ana, bia, caio]) await pedir(t, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const membro = async (t: string) => { const id = (await pedir(t, 'GET', '/eu')).json().usuario.id; return membros.find((m) => m.usuarioId === id)!.id; };
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Louvor', vagas: [{ instrumento: 'baixo', quantidade: 1 }, { instrumento: 'voz', quantidade: 1 }] })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min}/membros`, { membros: [
      { membroId: await membro(ana), instrumentos: ['baixo'] }, { membroId: await membro(bia), instrumentos: ['baixo', 'voz'] },
    ] });
    const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(5), ministerioId: min })).json().id;
    outro = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: dia(8), ministerioId: min })).json().id;
    await pedir(bia, 'POST', `/igrejas/${igreja}/indisponibilidades`, { inicio: dia(7.9), fim: dia(8.1) });
    await pedir(lider, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/va-${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } });
  });
  afterAll(async () => { await fechar?.(); });

  it('lista as vagas de cada um', async () => {
    const daAna = (await pedir(ana, 'GET', `/igrejas/${igreja}/vagas-abertas`)).json().itens as { cultoId: string; faltam: { funcao: string; possoPegar: boolean }[] }[];
    expect(daAna.map((v) => v.cultoId)).toEqual([culto, outro]);
    expect(daAna[0]!.faltam).toEqual([{ funcao: 'Baixo', faltam: 1, possoPegar: true }, { funcao: 'Voz', faltam: 1, possoPegar: false }]);
    expect((await pedir(bia, 'GET', `/igrejas/${igreja}/vagas-abertas`)).json().itens.map((v: { cultoId: string }) => v.cultoId)).toEqual([culto]);
    expect((await pedir(caio, 'GET', `/igrejas/${igreja}/vagas-abertas`)).json().itens).toEqual([]);
  });

  it('aprendiz entra na escala sem ocupar a vaga', async () => {
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens as { id: string; usuarioId: string }[];
    const idCaio = (await pedir(caio, 'GET', '/eu')).json().usuario.id;
    const membroCaio = membros.find((m) => m.usuarioId === idCaio)!.id;
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroCaio, funcao: 'Baixo', aprendiz: true });
    expect(r.statusCode).toBe(201);
    const item = r.json().escala.find((e: { membroId: string }) => e.membroId === membroCaio);
    expect(item.aprendiz).toBe(true);
    const daAna = (await pedir(ana, 'GET', `/igrejas/${igreja}/vagas-abertas`)).json().itens as { cultoId: string; faltam: { funcao: string }[] }[];
    expect(daAna[0]!.faltam.map((f) => f.funcao)).toContain('Baixo');
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(hist.some((f: string) => f.endsWith('em Baixo como aprendiz'))).toBe(true);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/escalas/${item.id}`)).statusCode).toBe(204);
  });

  it('a liderança vê quem pode pegar e chama essas pessoas', async () => {
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/cultos/${culto}/quem-pode-pegar`)).statusCode).toBe(403);
    const q = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto}/quem-pode-pegar`)).json();
    expect(q.faltam).toEqual([{ funcao: 'Baixo', faltam: 1 }, { funcao: 'Voz', faltam: 1 }]);
    expect(q.pessoas.map((p: { funcoes: string[] }) => p.funcoes)).toEqual(expect.arrayContaining([['Baixo'], ['Baixo', 'Voz']]));
    const antes = enviador.mensagens.length;
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/chamar-vagas`);
    expect(r.statusCode).toBe(200);
    expect(r.json().avisados).toBe(2);
    const novos = enviador.mensagens.slice(antes);
    expect(novos).toHaveLength(2);
    expect(novos.some((m) => m.assunto.startsWith('Falta Baixo ou Voz'))).toBe(true);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/chamar-vagas`)).statusCode).toBe(429);
  });

  it('pega a vaga, fecha para os outros e avisa a liderança', async () => {
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/pegar-vaga`, { funcao: 'Voz' })).statusCode).toBe(409);
    expect((await pedir(caio, 'POST', `/igrejas/${igreja}/cultos/${culto}/pegar-vaga`, { funcao: 'Baixo' })).statusCode).toBe(409);
    const r = await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${culto}/pegar-vaga`, { funcao: 'Baixo' });
    expect(r.statusCode).toBe(201);
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/cultos/${culto}/pegar-vaga`, { funcao: 'Baixo' })).statusCode).toBe(409);
    expect((await pedir(bia, 'POST', `/igrejas/${igreja}/cultos/${outro}/pegar-vaga`, { funcao: 'Baixo' })).statusCode).toBe(409);
    const c = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens.find((x: { id: string }) => x.id === culto);
    expect(c.escala).toEqual([expect.objectContaining({ funcao: 'Baixo', confirmacao: 'confirmado' })]);
    expect((await pedir(ana, 'GET', `/igrejas/${igreja}/vagas-abertas`)).json().itens.map((v: { cultoId: string }) => v.cultoId)).toEqual([outro]);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(push.enviados.some((e) => e.endpoint.endsWith(`va-${rodada}`) && e.carga.titulo === 'Vaga preenchida' && e.carga.corpo.includes('Baixo'))).toBe(true);
    expect((await pedir(ana, 'POST', `/igrejas/${igreja}/cultos/${randomUUID()}/pegar-vaga`, { funcao: 'Baixo' })).statusCode).toBe(404);
  });
});
