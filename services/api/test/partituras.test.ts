import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('partituras da igreja', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let dono: pg.Client;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const titulo = `Hino da Partitura ${rodada}`;
  let lider: string; let musico: string; let outro: string; let revisor: string;
  let igreja: string; let outraIgreja: string; let versao: string; let musica: string; let url: string; let id: string;
  const pedir = (token: string | null, method: 'GET' | 'POST' | 'PUT' | 'DELETE', caminho: string, payload?: object) =>
    app.inject({ method, url: `/v1${caminho}`, headers: token ? { authorization: `Bearer ${token}` } : {}, ...(payload ? { payload } : {}) });
  const pdf = Buffer.from('%PDF-1.4\nnotas-secretas');
  const corpo = (b: Buffer, mais: object = {}) =>
    ({ nome: 'Piano', arquivo: b.toString('base64'), origem: 'dominio_publico', detalheOrigem: 'Hinário antigo', declaro: true, ...mais });

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
    [lider, musico, outro, revisor] = await Promise.all(['pl', 'pm', 'po', 'pr'].map((n) => logar(app, enviador, `${n}-${rodada}@exemplo.com`))) as [string, string, string, string];
    await dono.query('insert into revisores (usuario_id) select id from usuarios where email = $1', [`pr-${rodada}@exemplo.com`]);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Partituras ${rodada}` })).json().id;
    outraIgreja = (await pedir(outro, 'POST', '/igrejas', { nome: `Vizinha P ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'Domínio público', versao: { nome: 'Coral' } })).json();
    musica = m.id;
    versao = m.versoes[0].id;
    url = `/igrejas/${igreja}/musicas/${musica}/versoes/${versao}/partituras`;
  });
  afterAll(async () => { await fechar?.(); });

  it('qualquer membro anexa e baixa o mesmo arquivo', async () => {
    const r = await pedir(musico, 'POST', url, corpo(pdf));
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ nome: 'Piano', tipo: 'application/pdf', tamanho: pdf.length, retirada: null });
    id = r.json().id;
    expect((await pedir(lider, 'GET', url)).json().itens).toHaveLength(1);
    const a = await pedir(lider, 'GET', `/igrejas/${igreja}/partituras/${id}/arquivo`);
    expect(a.rawPayload.equals(pdf)).toBe(true);
    expect(a.headers).toMatchObject({ 'content-type': 'application/pdf', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' });
  });

  it('recusa o que não é PDF nem imagem, o que passa de 5 MB e quem não declara', async () => {
    expect((await pedir(musico, 'POST', url, corpo(Buffer.from('<html><script>')))).json().erro).toBe('arquivo_invalido');
    expect((await pedir(musico, 'POST', url, corpo(pdf, { declaro: false }))).statusCode).toBe(400);
    const cheio = Buffer.concat([pdf, Buffer.alloc(5 * 1024 * 1024 - pdf.length)]);
    expect((await pedir(musico, 'POST', url, corpo(cheio, { nome: 'No limite' }))).statusCode).toBe(201);
    expect((await pedir(musico, 'POST', url, corpo(Buffer.concat([cheio, Buffer.alloc(3)])))).statusCode).toBe(400);
  });

  it('para em 10 por versão e no espaço da igreja', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Cheia ${rodada}`, origemDeclarada: 'Composição', versao: { nome: 'A' } })).json();
    const u = `/igrejas/${igreja}/musicas/${m.id}/versoes/${m.versoes[0].id}/partituras`;
    for (let i = 0; i < 10; i += 1) expect((await pedir(musico, 'POST', u, corpo(pdf))).statusCode).toBe(201);
    expect((await pedir(musico, 'POST', u, corpo(pdf))).json().erro).toBe('limite');
    await dono.query('update versao_partituras set tamanho = 200 * 1024 * 1024 where id = $1', [id]);
    expect((await pedir(musico, 'POST', url, corpo(pdf))).json().erro).toBe('sem_espaco');
    await dono.query('update versao_partituras set tamanho = $2 where id = $1', [id, pdf.length]);
  });

  it('outra igreja não lista, não baixa, não anexa e não apaga', async () => {
    const pela = url.replace(igreja, outraIgreja);
    expect((await pedir(outro, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', pela)).json()).toEqual({ itens: [] });
    expect((await pedir(outro, 'POST', pela, corpo(pdf))).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/partituras/${id}/arquivo`)).statusCode).toBe(404);
    expect((await pedir(outro, 'DELETE', `/igrejas/${outraIgreja}/partituras/${id}`)).statusCode).toBe(404);
  });

  it('aparece no culto; só a liderança apaga', async () => {
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: '2027-01-10T19:00:00-03:00' })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [{ musicaId: musica, versaoId: versao }, { musicaId: musica, versaoId: versao }] });
    const itens = (await pedir(musico, 'GET', `/igrejas/${igreja}/cultos/${culto}/partituras`)).json().itens as { id: string; nome: string }[];
    expect(itens.map((p) => p.nome)).toEqual(['Piano', 'No limite']);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/cultos/${culto}/partituras`)).statusCode).toBe(404);
    const apagar = `/igrejas/${igreja}/partituras/${itens[1]!.id}`;
    expect((await pedir(musico, 'DELETE', apagar)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', apagar)).statusCode).toBe(204);
  });

  it('a retirada apaga o arquivo e a versão não aceita partitura nem letra', async () => {
    await pedir(null, 'POST', '/direitos/pedidos', { nome: 'Dona da Obra', email: 'dona@exemplo.com', vinculo: 'titular', obra: titulo, autores: 'Dona', descricao: 'A partitura é minha.', declaro: true });
    const pedido = ((await pedir(revisor, 'GET', '/revisao/pedidos')).json().itens as { id: string; obra: string }[]).find((p) => p.obra === titulo)!;
    const achadas = (await pedir(revisor, 'GET', `/revisao/letras?titulo=${encodeURIComponent(titulo)}`)).json().itens;
    expect(achadas).toMatchObject([{ versaoId: versao, letra: false, partituras: 1, detalheOrigem: 'Hinário antigo' }]);
    expect((await pedir(revisor, 'POST', `/revisao/pedidos/${pedido.id}`, { versoes: [versao], motivo: 'Pedido da autora' })).statusCode).toBe(200);
    expect((await pedir(musico, 'GET', url)).json().itens).toMatchObject([{ id, retirada: { motivo: 'Pedido da autora' } }]);
    expect((await dono.query('select conteudo from versao_partituras where id = $1', [id])).rows).toEqual([{ conteudo: null }]);
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/partituras/${id}/arquivo`)).statusCode).toBe(404);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/partituras/${id}`)).statusCode).toBe(404);
    expect((await pedir(musico, 'POST', url, corpo(pdf))).statusCode).toBe(409);
    const letra = { conteudo: 'x', tom: null, origem: 'dominio_publico', detalheOrigem: 'Hinário', declaro: true };
    expect((await pedir(musico, 'PUT', url.replace(/partituras$/, 'letra'), letra)).statusCode).toBe(409);
  });
});
