import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { dobrar, montarIcs, montarIcsIgreja } from '../src/servicos/agenda.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('arquivo .ics', () => {
  it('escapa o texto, usa UTC e dobra linhas longas', () => {
    const ics = montarIcs('Ana Souza', [{
      escala_id: 'e1', culto_id: 'c1', data: '2026-12-27T22:00:00Z', local: 'Templo; sala 2', funcao: 'Voz',
      confirmacao: 'pendente', igreja: 'Igreja Cen', ministerio: 'Louvor, jovens', equipe: 'Ana (Voz), Bruno (Bateria)',
      alterado_em: '2026-12-20T10:00:00Z',
    }], 'https://app.teste/', new Date('2026-12-21T12:00:00Z'));
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('DTSTART:20261227T220000Z');
    expect(ics).toContain('DTEND:20261228T000000Z');
    expect(ics).toContain('SUMMARY:Voz · Louvor\\, jovens');
    expect(ics).toContain('LOCATION:Templo\\; sala 2');
    expect(ics).toContain('STATUS:TENTATIVE');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    for (const linha of ics.split('\r\n')) expect(Buffer.byteLength(linha)).toBeLessThanOrEqual(75);
  });
  it('agenda da igreja: um evento por encontro, com quem toca e o repertório', () => {
    const ics = montarIcsIgreja('Igreja Cen', [{
      culto_id: 'c1', data: '2026-12-27T22:00:00Z', local: 'Templo', tipo_evento: 'culto', titulo: 'Culto da família', ministerio: 'Louvor',
      equipe: 'Voz: Ana\nBateria: Bruno', musicas: 'Aclame, Grande é o Senhor', alterado_em: '2026-12-20T10:00:00Z',
    }, {
      culto_id: 'c2', data: '2026-12-23T23:00:00Z', local: null, tipo_evento: 'ensaio', titulo: null, ministerio: null,
      equipe: null, musicas: null, alterado_em: '2026-12-20T10:00:00Z',
    }], 'https://app.teste/', new Date('2026-12-21T12:00:00Z'));
    const corrido = ics.split('\r\n ').join('');
    expect(corrido).toContain('X-WR-CALNAME:Igreja Cen · MyGospelBand');
    expect(corrido).toContain('SUMMARY:Culto da família · Louvor');
    expect(corrido).toContain('Quem toca:\\nVoz: Ana\\nBateria: Bruno');
    expect(corrido).toContain('Repertório: Aclame\\, Grande é o Senhor');
    expect(corrido).toContain('SUMMARY:Ensaio');
    expect(corrido).toContain('Escala ainda sem ninguém.');
    expect(corrido).toContain('URL:https://app.teste/culto/c1');
    for (const linha of ics.split('\r\n')) expect(Buffer.byteLength(linha)).toBeLessThanOrEqual(75);
  });
  it('ensaio aparece no título do evento da agenda', () => {
    const ics = montarIcs('Ana', [{
      escala_id: 'e1', culto_id: 'c1', data: '2026-12-23T23:00:00Z', local: null, funcao: 'Violão', confirmacao: 'pendente',
      igreja: 'Igreja Cen', ministerio: 'Louvor', equipe: null, alterado_em: '2026-12-20T00:00:00Z', tipo_evento: 'ensaio', titulo: null,
    }], 'https://x');
    expect(ics).toContain('SUMMARY:Violão · Ensaio · Louvor');
  });

  it('dobra sem cortar caracteres acentuados ao meio', () => {
    const d = dobrar(`DESCRIPTION:${'ção '.repeat(40)}`);
    expect(d.split('\r\n ').join('')).toBe(`DESCRIPTION:${'ção '.repeat(40)}`);
  });
});

describe.skipIf(!temBanco)('agenda das escalas', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const caminho = (url: string) => new URL(url).pathname;
  let lider: string;
  let musico: string;
  let igreja: string;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const c = criarBanco(URL_APP!);
    app = await criarApp({ banco: c.banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, urlPublica: 'https://app.teste' });
    fechar = async () => { await app.close(); await c.pool.end(); };
    lider = await logar(app, enviador, `agenda-lider-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `agenda-musico-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Agenda ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    for (const [dias, funcao] of [[3, 'Violão'], [10, 'Voz']] as const) {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + dias * 86400_000).toISOString(), local: 'Templo' })).json().id;
      await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membro, funcao });
      if (dias === 3) {
        const musicaId = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Grande é o Senhor', origemDeclarada: 'teste' })).json().id as string;
        expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId, tom: 'G' }] })).statusCode).toBe(200);
      }
    }
  });
  afterAll(async () => { await fechar?.(); });

  it('começa desligada; ao ligar, o link traz as minhas escalas', async () => {
    expect((await pedir(musico, 'GET', '/eu/agenda')).json()).toEqual({ url: null });
    const { url } = (await pedir(musico, 'POST', '/eu/agenda')).json();
    expect(url).toMatch(/^https:\/\/app\.teste\/v1\/agenda\/[0-9a-f-]{36}-[A-Za-z0-9_-]{32}\.ics$/);
    expect((await pedir(musico, 'GET', '/eu/agenda')).json()).toEqual({ url });
    const r = await app.inject({ method: 'GET', url: caminho(url) });
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toContain('text/calendar');
    expect(r.body.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(r.body).toContain('SUMMARY:Violão · Agenda');
    // O encontro com repertório já traz as músicas na descrição; o outro continua só com o link.
    const corrido = r.body.replace(/\r\n /g, '');
    expect(corrido).toContain('Repertório:\\n1. Grande é o Senhor (G)\\nLetra\\, cifra e escala: https://app.teste/culto/');
    expect(corrido).toContain('Repertório e escala: https://app.teste/culto/');
    // O líder não está nessas escalas.
    const doLider = (await pedir(lider, 'POST', '/eu/agenda')).json().url;
    expect((await app.inject({ method: 'GET', url: caminho(doLider) })).body).not.toContain('BEGIN:VEVENT');
  });

  it('trocar o link invalida o antigo; desligar e ligar de novo não ressuscita link velho', async () => {
    const velho = (await pedir(musico, 'GET', '/eu/agenda')).json().url;
    const novo = (await pedir(musico, 'POST', '/eu/agenda')).json().url;
    expect(novo).not.toBe(velho);
    expect((await app.inject({ method: 'GET', url: caminho(velho) })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: caminho(novo) })).statusCode).toBe(200);
    expect((await pedir(musico, 'DELETE', '/eu/agenda')).json()).toEqual({ url: null });
    expect((await app.inject({ method: 'GET', url: caminho(novo) })).statusCode).toBe(404);
    const depois = (await pedir(musico, 'POST', '/eu/agenda')).json().url;
    expect([velho, novo]).not.toContain(depois);
    expect((await app.inject({ method: 'GET', url: caminho(velho) })).statusCode).toBe(404);
  });

  it('assinatura errada ou formato estranho dá 404', async () => {
    const url = (await pedir(musico, 'GET', '/eu/agenda')).json().url as string;
    const ruim = url.replace(/-([A-Za-z0-9_-])([A-Za-z0-9_-]{31})\.ics$/, (_t, a: string, b: string) => `-${a === 'A' ? 'B' : 'A'}${b}.ics`);
    expect((await app.inject({ method: 'GET', url: caminho(ruim) })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/v1/agenda/qualquer.ics' })).statusCode).toBe(404);
  });

  it('agenda da igreja: liderança liga, todo membro pega o link, mostra todos os encontros', async () => {
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/agenda`)).json()).toEqual({ url: null });
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/agenda`)).statusCode).toBe(403);
    const { url } = (await pedir(lider, 'POST', `/igrejas/${igreja}/agenda`)).json();
    expect(url).toMatch(new RegExp(`^https://app\\.teste/v1/agenda-igreja/${igreja}-[A-Za-z0-9_-]{32}\\.ics$`));
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/agenda`)).json()).toEqual({ url });
    const r = await app.inject({ method: 'GET', url: caminho(url) });
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toContain('text/calendar');
    expect(r.body.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    const corrido = r.body.split('\r\n ').join('');
    expect(corrido).toContain('Violão: ');
    expect(corrido).toContain(`X-WR-CALNAME:Agenda ${rodada} · MyGospelBand`);
    // A assinatura da igreja não serve no caminho da agenda pessoal, e vice-versa.
    expect((await app.inject({ method: 'GET', url: caminho(url).replace('/agenda-igreja/', '/agenda/') })).statusCode).toBe(404);
    // Quem não é da igreja nem vê se existe.
    const fora = await logar(app, enviador, `agenda-fora-${rodada}@exemplo.com`);
    expect((await pedir(fora, 'GET', `/igrejas/${igreja}/agenda`)).statusCode).toBe(404);
  });

  it('agenda da igreja filtrada por um ministério (mesmo link, ?ministerio=)', async () => {
    const { url } = (await pedir(lider, 'GET', `/igrejas/${igreja}/agenda`)).json();
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda da noite' })).json().id;
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 9 * 86_400_000).toISOString(), ministerioId: min })).statusCode).toBe(201);
    const todos = await app.inject({ method: 'GET', url: caminho(url) });
    const so = await app.inject({ method: 'GET', url: `${caminho(url)}?ministerio=${encodeURIComponent('banda da noite')}` });
    expect(so.statusCode).toBe(200);
    expect(so.body.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(todos.body.match(/BEGIN:VEVENT/g)!.length).toBeGreaterThan(1);
    expect(so.body.split('\r\n ').join('')).toContain(`X-WR-CALNAME:Agenda ${rodada} · Banda da noite · MyGospelBand`);
  });

  it('agenda da igreja: trocar invalida o antigo e desligar derruba o link', async () => {
    const velho = (await pedir(lider, 'GET', `/igrejas/${igreja}/agenda`)).json().url;
    const novo = (await pedir(lider, 'POST', `/igrejas/${igreja}/agenda`)).json().url;
    expect(novo).not.toBe(velho);
    expect((await app.inject({ method: 'GET', url: caminho(velho) })).statusCode).toBe(404);
    expect((await pedir(musico, 'DELETE', `/igrejas/${igreja}/agenda`)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/agenda`)).json()).toEqual({ url: null });
    expect((await app.inject({ method: 'GET', url: caminho(novo) })).statusCode).toBe(404);
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/agenda`)).json()).toEqual({ url: null });
  });

  it('horário de chegada e recado: salvam, aparecem na lista e entram nas agendas', async () => {
    const data = new Date(Date.now() + 20 * 86400_000);
    const novo = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: data.toISOString(), chegadaMin: 60, observacao: 'Roupa preta; trazer pedal' });
    expect(novo.statusCode).toBe(201);
    expect(novo.json()).toMatchObject({ chegadaMin: 60, observacao: 'Roupa preta; trazer pedal' });
    const id = novo.json().id;
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: data.toISOString(), chegadaMin: 300 })).statusCode).toBe(400);
    const membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { papel: string }) => m.papel === 'musico').id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${id}/escala`, { membroId: membro, funcao: 'Baixo' });
    const minha = (await pedir(musico, 'POST', '/eu/agenda')).json().url;
    const corrido = (await app.inject({ method: 'GET', url: caminho(minha) })).body.split('\r\n ').join('');
    expect(corrido).toMatch(/Chegar às \d\d:\d\d \(1h antes\)/);
    expect(corrido).toContain('Recado: Roupa preta\\; trazer pedal');
    const igrejaUrl = (await pedir(lider, 'POST', `/igrejas/${igreja}/agenda`)).json().url;
    expect((await app.inject({ method: 'GET', url: caminho(igrejaUrl) })).body.split('\r\n ').join('')).toContain('Recado: Roupa preta');
    const r = await app.inject({ method: 'PATCH', url: `/v1/igrejas/${igreja}/cultos/${id}`, headers: { authorization: `Bearer ${lider}` }, payload: { chegadaMin: null, observacao: null } });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ chegadaMin: null, observacao: null });
  });
});
