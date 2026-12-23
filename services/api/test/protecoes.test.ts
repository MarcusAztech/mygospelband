import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { enderecoDePush } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { enviadorWebPush } from '../src/servicos/push.js';
import { csvDoMes, SCRIPT_IMPRIMIR } from '../src/servicos/planilha.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO, type Cenario } from './ajuda.js';

const resumo = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

describe('endereço de notificação', () => {
  it('aceita só os serviços dos navegadores', () => {
    for (const bom of [
      'https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc', 'https://wns2-bl2p.notify.windows.com/w/?token=abc',
    ]) expect(enderecoDePush(bom), bom).toBe(true);
    for (const mau of [
      'http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://banco:5432/x', 'https://fcm.googleapis.com.mau.com/x',
      'https://maufcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a:b@fcm.googleapis.com/x', 'https://mau.com/?fcm.googleapis.com', 'nada',
    ]) expect(enderecoDePush(mau), mau).toBe(false);
  });

  it('inscrição antiga com outro endereço é apagada sem nenhum pedido', async () => {
    const e = enviadorWebPush({ publica: 'x', privada: 'y' }, 'https://exemplo.com');
    expect(await e.enviar({ endpoint: 'https://127.0.0.1:1/x', p256dh: 'x', auth: 'y' }, { titulo: 't', corpo: 'c', url: '/' })).toBe('sumiu');
  });
});

it('planilha: nome digitado não vira fórmula', () => {
  const linha = { data: 'dom, 03/01', hora: '19:00', encontro: 'Culto', local: '@casa', funcao: '+voz', pessoa: '=HYPERLINK("http://mau.com";"clique")', resposta: '-1' };
  const csv = csvDoMes([linha, { ...linha, pessoa: 'Ana\rBia', funcao: 'Baixo' }]);
  expect(csv).toContain(`;'@casa;'+voz;"'=HYPERLINK(""http://mau.com"";""clique"")";'-1\r\n`);
  expect(csv).toContain('"Ana\rBia"');
});

describe.skipIf(!temBanco)('proteções da API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let c: Cenario;
  let token: string;
  beforeAll(async () => {
    c = await prepararCenario();
    const pasta = mkdtempSync(join(tmpdir(), 'mgb-prot-'));
    mkdirSync(join(pasta, 'escuta'));
    writeFileSync(join(pasta, 'escuta/trabalhador.js'), 'self.onmessage = null;');
    writeFileSync(join(pasta, 'index.html'), '<html><script>window.a=1</script><script src="/x.js"></script>app</html>');
    const { banco, pool } = criarBanco(URL_APP!);
    const enviador = new EnviadorMemoria();
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, pastaWeb: pasta, confiarNoProxy: true, limiteLoginPorMinuto: 3 });
    app.get('/v1/teste-erro', async () => { throw new Error('Failed query: select segredo from usuarios params: ana@exemplo.com'); });
    app.get('/v1/teste-ip', async (req) => ({ ip: req.ip }));
    token = await logar(app as never, enviador, `ana-${c.rodada}@exemplo.com`);
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => fechar());

  it('só o trabalhador da escuta pode rodar WebAssembly, e só a tela dele fica isolada', async () => {
    const cabecalhos = async (url: string) => (await app.inject({ url })).headers;
    const pagina = await cabecalhos('/perfil');
    expect(pagina['content-security-policy']).not.toContain('wasm');
    expect(pagina['cross-origin-opener-policy']).toBeUndefined();
    const tela = await cabecalhos('/ouvir-musica?versao=1');
    expect(tela['content-security-policy']).toBe(pagina['content-security-policy']);
    expect(tela['cross-origin-opener-policy']).toBe('same-origin');
    expect(tela['cross-origin-embedder-policy']).toBe('require-corp');
    const trabalhador = await cabecalhos('/escuta/trabalhador.js');
    expect(trabalhador['content-security-policy']).toContain("script-src 'self' 'wasm-unsafe-eval';");
    expect(trabalhador['cross-origin-embedder-policy']).toBe('require-corp');
    // Endereço que não existe responde a página do app, com as regras dela.
    expect((await cabecalhos('/escuta/nada.js'))['content-security-policy']).toBe(pagina['content-security-policy']);
  });

  it('erro de dentro não conta nada para quem pediu', async () => {
    const r = await app.inject({ url: '/v1/teste-erro' });
    expect(r.statusCode).toBe(500);
    expect(r.json().erro).toBe('erro_interno');
    expect(r.body).not.toMatch(/select|ana@|Failed/);
  });

  it('o IP é o anotado pelo proxy, não o que o visitante escreveu', async () => {
    const r = await app.inject({ url: '/v1/teste-ip', headers: { 'x-forwarded-for': '1.1.1.1, 9.9.9.9, 203.0.113.7' } });
    expect(r.json().ip).toBe('203.0.113.7');
  });

  it('trocar o começo do X-Forwarded-For não escapa do limite do login', async () => {
    const codigos: number[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await app.inject({
        method: 'POST', url: '/v1/auth/entrar', headers: { 'x-forwarded-for': `10.0.0.${i}, 203.0.113.50` },
        payload: { email: `x${i}-${c.rodada}@exemplo.com`, codigo: '000000' },
      });
      codigos.push(r.statusCode);
    }
    expect(codigos).toEqual([401, 401, 401, 429, 429]);
  });

  it('página do app: só roda script do próprio endereço ou conhecido', async () => {
    const h = (await app.inject({ url: '/perfil' })).headers;
    const csp = String(h['content-security-policy']);
    const scripts = csp.split('; ').find((d) => d.startsWith('script-src'))!;
    expect(scripts).toBe(`script-src 'self' ${resumo(SCRIPT_IMPRIMIR)} ${resumo('window.a=1')}`);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(h).toMatchObject({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin' });
    expect(h['strict-transport-security']).toContain('max-age=');
    expect(h['permissions-policy']).toContain('microphone=(self)');
  });

  it('dados: nada carrega e nada fica guardado no caminho', async () => {
    for (const url of ['/v1/musicas', '/v1/nao-existe']) {
      const h = (await app.inject({ url })).headers;
      expect(h['content-security-policy']).toBe("default-src 'none'; frame-ancestors 'none'");
      expect(h['cache-control']).toBe('private, no-store');
    }
  });

  it('página de link assinado mantém o estilo e o formulário', async () => {
    const h = (await app.inject({ url: '/v1/avisos/nao-existe' })).headers;
    if (String(h['content-type']).startsWith('text/html')) expect(h['content-security-policy']).toContain("form-action 'self'");
  });

  it('ministério e equipe não aceitam gente nem ministério de outra igreja', async () => {
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const deB = (await dono.query(`insert into ministerios (igreja_id, nome) values ($1, 'De B') returning id`, [c.igrejaB])).rows[0].id;
    const membroA = (await dono.query('select id from membros where igreja_id = $1', [c.igrejaA])).rows[0].id;
    await dono.end();
    const pedir = (method: 'POST' | 'PUT', url: string, payload: object) =>
      app.inject({ method, url: `/v1/igrejas/${c.igrejaA}${url}`, headers: { authorization: `Bearer ${token}` }, payload });

    expect((await pedir('POST', '/ministerios', { nome: 'Com líder de fora', liderId: c.usuarioB })).statusCode).toBe(422);
    const m = await pedir('POST', '/ministerios', { nome: 'Meu', liderId: c.usuarioA });
    expect(m.statusCode).toBe(201);
    expect((await pedir('PUT', `/ministerios/${m.json().id}`, { nome: 'Meu', liderId: c.usuarioB })).statusCode).toBe(422);
    expect((await pedir('PUT', `/ministerios/${m.json().id}`, { nome: 'Meu', liderId: null })).statusCode).toBe(200);

    const equipe = { nome: 'Domingo', itens: [{ membroId: membroA, funcao: 'Voz' }] };
    expect((await pedir('POST', '/equipes', { ...equipe, ministerioId: deB })).statusCode).toBe(422);
    const e = await pedir('POST', '/equipes', { ...equipe, ministerioId: m.json().id });
    expect(e.statusCode).toBe(201);
    expect((await pedir('PUT', `/equipes/${e.json().id}`, { ...equipe, ministerioId: deB })).statusCode).toBe(422);
  });
});

describe.skipIf(!temBanco)('funções que rodam como dono', () => {
  it('têm search_path fechado e só o usuário da API executa', async () => {
    await migrar(URL_DONO!);
    const dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    try {
      const { rows } = await dono.query(`select p.proname from pg_proc p
        where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.proname like 'mgb\\_%'
          and (not coalesce('search_path=public, pg_temp' = any (p.proconfig), false)
            or p.proacl is null or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0))`);
      expect(rows).toEqual([]);
      const { rows: [t] } = await dono.query(`select has_database_privilege('mgb_app', current_database(), 'TEMP') as pode`);
      expect(t.pode).toBe(false);
    } finally { await dono.end(); }
  });
});
