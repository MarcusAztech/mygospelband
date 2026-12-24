import { readdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { AVISOS } from '../src/idioma/avisos.js';
import { traduzirAviso, traduzirPush } from '../src/idioma/push.js';
import { cargaDoAviso, type AvisoReservado } from '../src/servicos/avisos.js';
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
