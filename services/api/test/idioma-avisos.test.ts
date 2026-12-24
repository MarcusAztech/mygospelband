import { readdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { AVISOS } from '../src/idioma/avisos.js';
import { traduzirAviso, traduzirPush } from '../src/idioma/push.js';
import { traduzirLideranca } from '../src/idioma/index.js';
import { traduzirDaLideranca, traduzirResumo } from '../src/idioma/lideranca.js';
import { EnviadorConsole } from '../src/auth/email.js';
import { comIdioma } from '../src/idioma/email.js';
import { fraseDoHistorico } from '../src/servicos/historico.js';
import { idiomaDoNavegador, pagina } from '../src/servicos/pagina.js';
import { cargaDoAviso, mensagemDoAviso, type AvisoReservado } from '../src/servicos/avisos.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const aviso = {
  aviso_id: 'a', tipo: 'escalado', escala_id: 'e1', usuario_id: 'u', email: 'x@y', nome: 'Ana', igreja: 'Cen', ministerio: null,
  culto_id: 'c1', data: '2026-12-27T22:00:00Z', local: null, funcao: 'Baixo', quem: 'Rui', tipo_evento: 'culto', chegada_min: 60,
} satisfies AvisoReservado;

describe('idioma dos avisos no celular', () => {
  it('o aviso da escala sai inteiro no idioma de quem recebe', () => {
    const en = traduzirPush(cargaDoAviso(aviso, 'segredo'), 'en');
    expect(en).toMatchObject({ titulo: 'You\'re on the schedule', corpo: 'Bass at the service, Sunday, December 27 at 19:00. Tap to confirm.' });
    expect(en.acoes!.map((a) => a.titulo)).toEqual(['I\'ll be there', 'I can\'t']);
    expect(traduzirPush(cargaDoAviso({ ...aviso, tipo: 'lembrete', repertorio: ['A', 'B'] as never }), 'es')).toMatchObject({
      titulo: 'Mañana hay culto', corpo: 'Bajo, domingo 27 de diciembre, a las 19:00. Llega a las 18:00 (1h antes). 2 canciones en el repertorio.',
    });
    expect(traduzirPush(cargaDoAviso({ ...aviso, tipo: 'recusou', substitutos: ['Bia Souza'] }), 'en').corpo)
      .toBe('Bass at the service, Sunday, December 27 at 19:00. Who can: Bia.');
  });

  it('em português fica como foi escrito, e o que a pessoa escreveu também', () => {
    const carga = { titulo: 'Recado de Ana', corpo: 'Gente, ensaio mais cedo. Levem água!', url: '/' };
    expect(traduzirPush(carga, 'pt')).toBe(carga);
    expect(traduzirPush(carga, 'en')).toMatchObject({ titulo: 'Notice from Ana', corpo: carga.corpo });
    const solto = 'Pão e vinho na mesa\nvem ou não?';
    expect(traduzirAviso(solto, 1)).toBe(solto);
    expect(traduzirPush({ titulo: 'Ana chamou você no Louvor', corpo: 'Toque para ver.', escrito: true, url: '/' }, 'en'))
      .toMatchObject({ titulo: 'Ana mentioned you in Louvor', corpo: 'Toque para ver.' });
  });

  it('todo título ou corpo fixo de notificação tem tradução', () => {
    const fontes = ['src/rotas', 'src/servicos'].flatMap((pasta) => readdirSync(pasta).map((f) => readFileSync(`${pasta}/${f}`, 'utf8')))
      .filter((t) => /avisarPorPush|push\??\.avisar|CargaPush/.test(t));
    const fixos = fontes.flatMap((t) => [...t.matchAll(/\b(?:titulo|corpo|feito): '((?:[^'\\]|\\.)*[a-zà-ú] [^'\\]*)'/g)].map((m) => m[1]!));
    expect(fixos.length).toBeGreaterThan(15);
    expect([...new Set(fixos.filter((f) => traduzirAviso(f, 1) === f && !Object.hasOwn(AVISOS, f)))]).toEqual([]);
  });
});

describe.skipIf(!temBanco)('idioma guardado de cada pessoa', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  let token: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    fechar = async () => { await app.close(); await b.pool.end(); };
    token = await logar(app, enviador, `idioma-push-${rodada}@exemplo.com`);
  });
  afterAll(async () => { await fechar?.(); });

  it('a notificação sai no idioma em que o app foi aberto', async () => {
    const pedir = (method: 'GET' | 'POST', url: string, idioma?: string, payload?: object) => app.inject({
      method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}`, ...(idioma ? { 'accept-language': idioma } : {}) }, ...(payload ? { payload } : {}),
    });
    await pedir('POST', '/eu/push', undefined, { endpoint: `https://fcm.googleapis.com/fcm/send/${rodada}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, aparelho: 'Chrome no Android' });
    const titulos = async () => {
      push.enviados = [];
      await pedir('POST', '/eu/push/teste');
      return push.enviados.map((e) => e.carga.titulo);
    };
    expect(await titulos()).toEqual(['Notificações ligadas']);
    expect((await pedir('GET', '/eu', 'en-US')).statusCode).toBe(200);
    await pedir('GET', '/eu');
    expect(await titulos()).toEqual(['Notifications on']);
    await pedir('GET', '/eu', 'pt-BR');
    expect(await titulos()).toEqual(['Notificações ligadas']);
  });
});

describe('páginas abertas por link, no idioma do navegador', () => {
  it('escolhe pelo primeiro idioma e marca o html', () => {
    expect(['es-AR,es;q=0.9', 'en', 'pt-BR,en;q=0.5', 'fr', undefined].map(idiomaDoNavegador)).toEqual(['es', 'en', 'pt', 'pt', 'pt']);
    expect(pagina('Oi', '<p></p>', '', 'en')).toContain('<html lang="en">');
    expect(pagina('Oi', '<p></p>')).toContain('<html lang="pt-BR">');
  });

  it.skipIf(!temBanco)('link que não vale mais responde em inglês e espanhol', async () => {
    const b = criarBanco(URL_APP!);
    const app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador: new EnviadorMemoria() });
    const abrir = async (url: string, idioma: string) => (await app.inject({ method: 'GET', url: `/v1${url}`, headers: { 'accept-language': idioma } })).body;
    const id = randomUUID();
    for (const url of [`/avisos/escala/${id}`, `/avisos/parar?u=${id}`, `/responsavel/${id}`, `/repertorio/${id}/${id}`]) {
      expect(await abrir(url, 'en-US'), url).toContain('Link not found');
      expect(await abrir(url, 'es'), url).toContain('Enlace no encontrado');
    }
    await app.close(); await b.pool.end();
  });
});

describe('histórico da liderança no idioma do app', () => {
  it('as frases saem em inglês e espanhol, com nomes e datas', () => {
    const nomes = new Map([['m1', 'Ana']]);
    const d = { membroId: 'm1', funcao: 'Baixo', rascunho: true };
    expect(fraseDoHistorico('escalar', 'escalas', d, nomes, 'en')).toBe('scheduled Ana on Bass (draft)');
    expect(fraseDoHistorico('escalar', 'escalas', d, nomes, 'es')).toBe('programó a Ana en Bajo (borrador)');
    expect(fraseDoHistorico('escalar', 'escalas', d, nomes)).toBe('escalou Ana em Baixo (rascunho)');
    expect(fraseDoHistorico('criar', 'escalas_fixas', { membroId: 'm1', instrumento: 'baixo', recorrencia: 'xx' }, nomes, 'en')).toBe('gave Ana a fixed spot on bass');
    expect(fraseDoHistorico('apagar', 'cultos', { tipo: 'ensaio', data: '2026-12-27T22:00:00Z' }, nomes, 'en')).toMatch(/^canceled a rehearsal on Sun/);
    expect(['Todo domingo', 'Toda 2ª terça do mês', 'última sexta do mês'].map((r) => traduzirAviso(r, 1))).toEqual(['Every Sunday', 'Every 2nd Tuesday of the month', 'last Friday of the month']);
  });
});

describe('e-mails no idioma de quem recebe', () => {
  it('o mesmo aviso sai nos três idiomas, sem sobra em português', () => {
    const m = mensagemDoAviso(aviso, 'https://x.test', 'segredo');
    expect(m.assunto).toBe('Você está na escala: Baixo, domingo, 27 de dezembro, às 19:00');
    expect(m.em!('en').assunto).toBe('You\'re on the schedule: Bass, Sunday, December 27 at 19:00');
    expect(m.em!('es').assunto).toBe('Estás en la programación: Bajo, domingo 27 de diciembre, a las 19:00');
    for (const tipo of ['escalado', 'lembrete', 'recusou', 'sem_resposta'] as const) {
      const msg = mensagemDoAviso({ ...aviso, tipo }, 'https://x.test', 'segredo');
      expect(msg.em!('en').texto, tipo).not.toMatch(/Quando|Função|você|no culto/);
      expect(msg.em!('es').texto, tipo).not.toMatch(/Quando|Função|você/);
    }
  });

  it.skipIf(!temBanco)('o envio escolhe pelo idioma guardado, e o código de entrada pelo do aparelho', async () => {
    const enviador = new EnviadorMemoria();
    const b = criarBanco(URL_APP!);
    const app = await criarApp({ banco: b.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    const email = `idioma-email-${randomUUID().slice(0, 8)}@exemplo.com`;
    const token = await logar(app, enviador, email);
    const eu = (await app.inject({ method: 'GET', url: '/v1/eu', headers: { authorization: `Bearer ${token}`, 'accept-language': 'es-419' } })).json();
    const carta = mensagemDoAviso({ ...aviso, usuario_id: eu.usuario.id, email }, 'https://x.test', 'segredo');
    enviador.mensagens = [];
    await comIdioma(b.banco, enviador).enviar(carta);
    expect(enviador.mensagens.map((e) => e.assunto)).toEqual([carta.em!('es').assunto]);
    expect(enviador.mensagens[0]).not.toHaveProperty('em');
    const linhas: string[] = [];
    await new EnviadorConsole((l) => linhas.push(l)).enviarCodigo(email, '123456', 'en');
    expect(linhas[0]).toContain('123456 is your MyGospelBand code');
    await app.close(); await b.pool.end();
  });
});

describe('listas da liderança e resumo semanal', () => {
  it('traduz o resumo sem mexer em nomes e no que foi escrito', () => {
    const m = traduzirResumo({
      assunto: 'Semana na Igreja Cen: 2 encontros, 1 para resolver',
      texto: ['Oi, Ana!', '', 'Para resolver (1):', '• domingo, 27 de dezembro, às 19:00 · Culto · Louvor: Rui não pode ir (Baixo)',
        '• Louvor: 2 sugestões novas na caixinha.', '• Louvor: "Comprar cabos", prazo em 30/12.', '   Melhorar: chegar mais cedo', 'Baixo: Ana ✓, Voz: Bia ⏳', 'Repertório: 3 músicas'].join('\n'),
    }, 1);
    expect(m.assunto).toBe('Week at Igreja Cen: 2 gatherings, 1 to sort out');
    expect(m.texto.split('\n')).toEqual(['Hi, Ana!', '', 'To sort out (1):', '• Sunday, December 27 at 19:00 · Service · Louvor: Rui can\'t make it (Bass)',
      '• Louvor: 2 new suggestions in the box.', '• Louvor: "Comprar cabos", due 30/12.', '   Improve: chegar mais cedo', 'Bass: Ana ✓, Vocals: Bia ⏳', 'Setlist: 3 songs']);
  });
  it('frases de cuidado, cobertura e sugestão', () => {
    expect(traduzirDaLideranca('Ana recusou as últimas 3 escalas. Vale uma conversa.', 1)).toBe('Ana declined the last 3 schedules. Worth a talk.');
    expect(traduzirDaLideranca('Só Ana toca baixo: se faltar, a vaga fica aberta. Que tal escalar alguém como aprendiz junto?', 0))
      .toBe('Solo Ana toca bajo: si falta, el puesto queda libre. ¿Qué tal programar a alguien como aprendiz?');
    expect(traduzirDaLideranca('vai junto com Ana; tocou 2 vezes nos últimos 60 dias', 1)).toBe('goes along with Ana; played 2 times in the last 60 days');
    expect(traduzirLideranca({ nome: 'Natal', destaques: ['A presença caiu de 90% para 60% em maio.'] }, 1)).toEqual({ nome: 'Natal', destaques: ['Attendance fell from 90% to 60% in May.'] });
  });
});
