import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco, type Banco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { assinar, cargaDoAviso, conferir, dataPorExtenso, mensagemDoAviso, rodarAvisos } from '../src/servicos/avisos.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('assinatura dos links', () => {
  it('confere só a assinatura certa, do tipo certo', () => {
    const id = randomUUID();
    const t = assinar(SEGREDO_TESTE, 'escala', id);
    expect(conferir(SEGREDO_TESTE, 'escala', id, t)).toBe(true);
    expect(conferir(SEGREDO_TESTE, 'parar', id, t)).toBe(false);
    expect(conferir(SEGREDO_TESTE, 'escala', randomUUID(), t)).toBe(false);
    expect(conferir('outro-segredo-com-mais-de-32-caracteres!!', 'escala', id, t)).toBe(false);
    expect(conferir(SEGREDO_TESTE, 'escala', id, undefined)).toBe(false);
  });
  it('escreve a data no horário de Brasília', () => {
    expect(dataPorExtenso('2026-12-27T22:00:00Z')).toBe('domingo, 27 de dezembro, às 19:00');
  });
  it('chama de ensaio ou pelo nome quando não é culto', () => {
    const base = {
      aviso_id: randomUUID(), escala_id: randomUUID(), usuario_id: randomUUID(), email: 'ana@exemplo.com', nome: 'Ana Souza',
      igreja: 'Igreja Cen', ministerio: 'Louvor', culto_id: randomUUID(), data: '2026-12-23T23:00:00Z', local: null,
      funcao: 'Violão', quem: 'Bia',
    };
    const lembrete = mensagemDoAviso({ ...base, tipo: 'lembrete', tipo_evento: 'ensaio' }, 'https://x', SEGREDO_TESTE);
    expect(lembrete.assunto).toBe('Amanhã tem ensaio: Violão, quarta-feira, 23 de dezembro, às 20:00');
    expect(lembrete.texto).not.toContain('Repertório:\n');
    // Com repertório, o lembrete já traz as músicas e os tons, e a notificação diz quantas são.
    const repertorio = [
      { musicaId: randomUUID(), titulo: 'Grande é o Senhor', tom: 'G', ordem: 1, versao: null },
      { musicaId: randomUUID(), titulo: 'Santo', tom: null, ordem: 2, versao: null },
    ];
    const comMusicas = mensagemDoAviso({ ...base, tipo: 'lembrete', repertorio }, 'https://x', SEGREDO_TESTE);
    expect(comMusicas.texto).toContain('Repertório:\n1. Grande é o Senhor (G)\n2. Santo\n\nLetra, cifra e escala completa: ');
    expect(cargaDoAviso({ ...base, tipo: 'lembrete', repertorio }).corpo).toMatch(/ 2 músicas no repertório\.$/);
    const escalado = mensagemDoAviso({ ...base, tipo: 'escalado', tipo_evento: 'ensaio', titulo: 'Ensaio de Natal' }, 'https://x', SEGREDO_TESTE);
    expect(escalado.texto).toContain('para tocar no ensaio “Ensaio de Natal” da Igreja Cen (Louvor)');
    const recusou = mensagemDoAviso({ ...base, tipo: 'recusou', tipo_evento: 'evento', titulo: 'Casamento' }, 'https://x', SEGREDO_TESTE);
    expect(recusou.texto).toContain('Bia avisou que não pode ir ao evento “Casamento” da Igreja Cen');
    expect(recusou.texto).toContain('abra “Casamento” e toque');
    // Sem tipo (culto) continua como antes.
    expect(mensagemDoAviso({ ...base, tipo: 'lembrete' }, 'https://x', SEGREDO_TESTE).assunto).toMatch(/^Amanhã tem culto: /);
    const falta = mensagemDoAviso({ ...base, tipo: 'sem_resposta', tipo_evento: 'ensaio' }, 'https://x', SEGREDO_TESTE);
    expect(falta.assunto).toMatch(/^Falta sua resposta: /);
    expect(falta.texto).toContain('na escala do ensaio da');
    // Chegada e recado vão para quem toca, não para a liderança no "recusou".
    const comRecado = { ...base, chegada_min: 60, observacao: 'Roupa preta' };
    for (const tipo of ['escalado', 'lembrete', 'sem_resposta'] as const) {
      const t = mensagemDoAviso({ ...comRecado, tipo }, 'https://x', SEGREDO_TESTE).texto;
      expect(t).toContain('Função: Violão\nChegar às 19:00 (1h antes)\nRecado da liderança: Roupa preta');
    }
    expect(mensagemDoAviso({ ...comRecado, tipo: 'recusou' }, 'https://x', SEGREDO_TESTE).texto).not.toContain('Roupa preta');
    expect(falta.texto).toContain('/v1/avisos/escala/');
  });
});

describe.skipIf(!temBanco)('avisos da escala por e-mail', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const URL = 'https://app.teste';
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const dono = new pg.Client({ connectionString: URL_DONO });
  const rodar = () => rodarAvisos(banco, { enviador, segredo: SEGREDO_TESTE, urlPublica: URL, limite: 1000 });
  const doMusico = () => enviador.mensagens.filter((m) => m.para === emailMusico);
  const emailMusico = `aviso-musico-${rodada}@exemplo.com`;

  let lider: string;
  let musico: string;
  let igreja: string;
  let membroMusico: string;
  let escalaAmanha: string;
  let escalaLonge: string;

  /** Cria um culto e põe o músico na escala; volta o relógio da escala para parecer antiga. */
  async function escalar(horasAteCulto: number, criadaHaHoras: number): Promise<string> {
    const data = new Date(Date.now() + horasAteCulto * 3600_000).toISOString();
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data, local: 'Templo', chegadaMin: 30, observacao: 'Roupa preta' })).json().id;
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membroMusico, funcao: 'Baixo' });
    expect(r.statusCode).toBe(201);
    const id = (r.json().escala as { id: string; membroId: string | null }[]).find((x) => x.membroId === membroMusico)!.id;
    await dono.query(`update escalas set criado_em = now() - make_interval(hours => $2) where id = $1`, [id, criadaHaHoras]);
    return id;
  }

  beforeAll(async () => {
    await migrar(URL_DONO!);
    await dono.connect();
    const c = criarBanco(URL_APP!);
    banco = c.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await c.pool.end(); await dono.end(); };
    lider = await logar(app, enviador, `aviso-lider-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, emailMusico);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Avisos ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    membroMusico = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens
      .find((m: { papel: string }) => m.papel === 'musico').id;
  });
  afterAll(async () => { await fechar?.(); });

  it('espera 2 minutos antes de avisar quem acabou de entrar na escala', async () => {
    const recente = await escalar(72, 0);
    await dono.query(`update escalas set criado_em = now() where id = $1`, [recente]);
    await rodar();
    expect(doMusico()).toHaveLength(0);
  });

  it('avisa quem foi escalado uma vez só, com o link para responder', async () => {
    escalaLonge = await escalar(72, 1);
    await rodar();
    await rodar();
    const m = doMusico().filter((x) => x.assunto.startsWith('Você está na escala'));
    expect(m).toHaveLength(1);
    expect(m[0]!.texto).toContain('Baixo');
    expect(m[0]!.texto).toMatch(/Chegar às \d\d:\d\d \(30 min antes\)\nRecado da liderança: Roupa preta/);
    expect(m[0]!.texto).toContain(`${URL}/v1/avisos/escala/${escalaLonge}?t=${assinar(SEGREDO_TESTE, 'escala', escalaLonge)}`);
    expect(m[0]!.texto).toContain('/v1/avisos/parar?u=');
  });

  it('manda o lembrete na véspera, só para quem não recusou', async () => {
    escalaAmanha = await escalar(20, 48);
    const recusada = await escalar(21, 48);
    await dono.query(`update escalas set confirmacao = 'recusado' where id = $1`, [recusada]);
    const antes = doMusico().length;
    await rodar();
    const novos = doMusico().slice(antes);
    expect(novos.filter((x) => x.assunto.startsWith('Amanhã tem culto'))).toHaveLength(1);
    await rodar();
    expect(doMusico().length).toBe(antes + novos.length);
  });

  it('lembra uma vez quem não respondeu, de 1 a 3 dias antes', async () => {
    const devida = await escalar(48, 30);
    await escalar(48, 10); // entrou faz pouco: ainda não cobra
    await escalar(100, 30); // falta mais de 3 dias
    const confirmada = await escalar(50, 30);
    await dono.query(`update escalas set confirmacao = 'confirmado' where id = $1`, [confirmada]);
    const antes = doMusico().length;
    await rodar();
    const falta = doMusico().slice(antes).filter((x) => x.assunto.startsWith('Falta sua resposta'));
    expect(falta).toHaveLength(1);
    expect(falta[0]!.texto).toContain(`/v1/avisos/escala/${devida}?t=`);
    await rodar();
    expect(doMusico().slice(antes).filter((x) => x.assunto.startsWith('Falta sua resposta'))).toHaveLength(1);
  });

  it('o link mostra a página e o botão confirma; link adulterado não vale', async () => {
    const t = assinar(SEGREDO_TESTE, 'escala', escalaLonge);
    const ver = await app.inject({ method: 'GET', url: `/v1/avisos/escala/${escalaLonge}?t=${t}` });
    expect(ver.statusCode).toBe(200);
    expect(ver.body).toContain('Vou estar lá');
    expect((await app.inject({ method: 'GET', url: `/v1/avisos/escala/${escalaLonge}?t=${t.startsWith('x') ? 'y' : 'x'}${t.slice(1)}` })).statusCode).toBe(404);
    // Abrir o link não muda nada.
    expect((await dono.query(`select confirmacao from escalas where id = $1`, [escalaLonge])).rows[0].confirmacao).toBe('pendente');
    const r = await app.inject({ method: 'POST', url: `/v1/avisos/escala/${escalaLonge}?t=${t}&r=confirmado`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: '' });
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain('Obrigado');
    expect((await dono.query(`select confirmacao from escalas where id = $1`, [escalaLonge])).rows[0].confirmacao).toBe('confirmado');
    const a = await dono.query(`select via, depois from auditoria where entidade_id = $1 order by criado_em desc limit 1`, [escalaLonge]);
    expect(a.rows[0]).toMatchObject({ via: 'sistema', depois: { confirmacao: 'confirmado', por: 'e-mail' } });
  });

  it('quando alguém recusa, a liderança recebe um aviso (depois de 2 minutos, uma vez só)', async () => {
    const emailLider = `aviso-lider-${rodada}@exemplo.com`;
    const doLider = () => enviador.mensagens.filter((m) => m.para === emailLider);
    // A liderança toca baixo e está livre: o aviso já diz quem pode.
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: ['baixo'] })).statusCode).toBe(200);
    const nomeLider = (await pedir(lider, 'GET', '/eu')).json().usuario.nome as string;
    const e = await escalar(70, 1);
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/escalas/${e}/confirmacao`, { confirmacao: 'recusado' })).statusCode).toBe(200);
    await rodar();
    expect(doLider()).toHaveLength(0); // acabou de recusar: espera um pouco
    await dono.query(`alter table escalas disable trigger tocar_alterado_em`);
    try {
      await dono.query(`update escalas set alterado_em = now() - interval '3 minutes' where id = $1`, [e]);
    } finally { await dono.query(`alter table escalas enable trigger tocar_alterado_em`); }
    await rodar();
    await rodar();
    expect(doLider()).toHaveLength(1);
    const m = doLider()[0]!;
    expect(m.assunto).toMatch(/^aviso-musico-.* não pode tocar /);
    expect(m.texto).toContain('Achar substituto');
    expect(m.texto).toContain('Função: Baixo');
    expect(m.texto).toContain(`Quem está livre e toca Baixo, pelo rodízio: ${nomeLider}.`);
    await pedir(lider, 'PUT', `/igrejas/${igreja}/eu/instrumentos`, { instrumentos: [] });
  });

  it('falha no envio volta a tentar depois', async () => {
    const falha = { enviarCodigo: async () => {}, enviar: async () => { throw new Error('caixa fora do ar'); } };
    const e = await escalar(80, 1);
    await rodarAvisos(banco, { enviador: falha, segredo: SEGREDO_TESTE, urlPublica: URL, limite: 1000 });
    const linha = (await dono.query(`select estado, erro from avisos where escala_id = $1`, [e])).rows[0];
    expect(linha).toMatchObject({ estado: 'falhou', erro: 'caixa fora do ar' });
    // O gatilho tocar_alterado_em renova a data em todo update: desliga só para envelhecer a linha.
    await dono.query(`alter table avisos disable trigger tocar_alterado_em`);
    try {
      await dono.query(`update avisos set alterado_em = now() - interval '11 minutes' where escala_id = $1`, [e]);
    } finally { await dono.query(`alter table avisos enable trigger tocar_alterado_em`); }
    await rodar();
    expect((await dono.query(`select estado, tentativas from avisos where escala_id = $1`, [e])).rows[0]).toMatchObject({ estado: 'enviado', tentativas: 2 });
  });

  it('quem desliga os avisos (no app ou pelo link) não recebe mais', async () => {
    expect((await pedir(musico, 'PUT', '/eu/avisos', { email: false })).json()).toEqual({ email: false });
    expect((await pedir(musico, 'GET', '/eu')).json().usuario.avisosEmail).toBe(false);
    const antes = doMusico().length;
    await escalar(90, 1);
    await rodar();
    expect(doMusico().length).toBe(antes);

    await pedir(musico, 'PUT', '/eu/avisos', { email: true });
    const eu = (await pedir(musico, 'GET', '/eu')).json().usuario.id as string;
    const t = assinar(SEGREDO_TESTE, 'parar', eu);
    expect((await app.inject({ method: 'GET', url: `/v1/avisos/parar?u=${eu}&t=${t}` })).body).toContain('Parar os avisos');
    await app.inject({ method: 'POST', url: `/v1/avisos/parar?u=${eu}&t=${t}`, headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: '' });
    expect((await pedir(musico, 'GET', '/eu')).json().usuario.avisosEmail).toBe(false);
  });

  it('a tabela de avisos é fechada para o usuário da API', async () => {
    const app2 = new pg.Client({ connectionString: URL_APP });
    await app2.connect();
    try {
      await expect(app2.query('select * from avisos')).rejects.toThrow();
    } finally { await app2.end(); }
  });
});
