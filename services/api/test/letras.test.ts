import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('letra com cifra da igreja', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let dono: pg.Client;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const titulo = `Canção do Avô ${rodada}`;
  let lider: string; let musico: string; let outro: string; let revisor: string;
  let igreja: string; let outraIgreja: string; let musica: string; let versao: string; let url: string;
  const pedir = (token: string | null, method: 'GET' | 'POST' | 'PUT' | 'DELETE', caminho: string, payload?: object) =>
    app.inject({ method, url: `/v1${caminho}`, headers: token ? { authorization: `Bearer ${token}` } : {}, ...(payload ? { payload } : {}) });
  const letra = { conteudo: '[Verso]\r\nG      D\nPalavra segredo-da-letra  \n', tom: 'G', origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true };
  const pedido = { nome: 'Dona da Obra', email: 'dona@exemplo.com', vinculo: 'titular', obra: 'cancao do avo', autores: 'Dona da Obra', descricao: 'A letra é minha e não autorizei.', declaro: true };

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
    lider = await logar(app, enviador, `ll-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `lm-${rodada}@exemplo.com`);
    outro = await logar(app, enviador, `lo-${rodada}@exemplo.com`);
    revisor = await logar(app, enviador, `lr-${rodada}@exemplo.com`);
    await dono.query('insert into revisores (usuario_id) select id from usuarios where email = $1', [`lr-${rodada}@exemplo.com`]);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Letras ${rodada}` })).json().id;
    outraIgreja = (await pedir(outro, 'POST', '/igrejas', { nome: `Vizinha L ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'Composição', versao: { nome: 'Ao vivo', tom: 'G' } })).json();
    musica = m.id;
    versao = m.versoes[0].id;
    url = `/igrejas/${igreja}/musicas/${musica}/versoes/${versao}/letra`;
  });
  afterAll(async () => { await fechar?.(); });

  it('qualquer membro salva, dizendo a origem; o espaço do começo da linha fica, o do fim sai', async () => {
    expect((await pedir(musico, 'GET', url)).statusCode).toBe(404);
    for (const ruim of [{ declaro: false }, { detalheOrigem: '' }, { conteudo: ' \n ' }, { conteudo: 'a'.repeat(20_001) }]) {
      expect((await pedir(musico, 'PUT', url, { ...letra, ...ruim })).statusCode).toBe(400);
    }
    const r = await pedir(musico, 'PUT', url, letra);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ versaoId: versao, musicaId: musica, conteudo: '[Verso]\nG      D\nPalavra segredo-da-letra', tom: 'G',
      origem: 'composicao_propria', detalheOrigem: 'Nossa banda', retirada: null });
    expect((await pedir(lider, 'PUT', url, { ...letra, conteudo: '   G\nsegredo-da-letra' })).json().conteudo).toBe('   G\nsegredo-da-letra');
  });

  it('a liderança baixa todas as letras da igreja em páginas', async () => {
    const cria = async (t: string) => {
      const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: t, origemDeclarada: 'Composição', versao: { nome: 'Original' } })).json();
      await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${m.id}/versoes/${m.versoes[0].id}/letra`, letra);
      return m;
    };
    const novas = [await cria(`Página A ${rodada}`), await cria(`Página B ${rodada}`)];
    const p1 = (await pedir(lider, 'GET', `/igrejas/${igreja}/letras?limite=2`)).json();
    expect(p1.itens).toHaveLength(2);
    const p2 = (await pedir(lider, 'GET', `/igrejas/${igreja}/letras?limite=2&depois=${p1.depois}`)).json();
    expect(p2.depois).toBeNull();
    expect([...p1.itens, ...p2.itens].map((l: { versaoId: string }) => l.versaoId).sort()).toEqual([versao, ...novas.map((m) => m.versoes[0].id)].sort());
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/letras`)).statusCode).toBe(403);
    expect((await pedir(outro, 'GET', `/igrejas/${igreja}/letras`)).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/letras`)).json()).toEqual({ itens: [], depois: null });
    for (const m of novas) await pedir(lider, 'DELETE', `/igrejas/${igreja}/musicas/${m.id}`);
  });

  it('qualquer membro vê quais versões já têm cifra, sem o texto; outra igreja não', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Sem cifra ${rodada}`, origemDeclarada: 'Composição', versao: { nome: 'Original' } })).json();
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/letras/versoes`)).json()).toEqual({ versoes: [versao], semAcordes: [] });
    expect((await pedir(outro, 'GET', `/igrejas/${igreja}/letras/versoes`)).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/letras/versoes`)).json()).toEqual({ versoes: [], semAcordes: [] });
    // Só a letra, sem acordes: ainda falta a cifra.
    const nova = m.versoes[0].id as string;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${m.id}/versoes/${nova}/letra`, { conteudo: '[Verso]\nlinha sem acorde', origem: 'composicao_propria', detalheOrigem: 'Banda', declaro: true });
    const vistas = (await pedir(musico, 'GET', `/igrejas/${igreja}/letras/versoes`)).json();
    expect([vistas.versoes.sort(), vistas.semAcordes]).toEqual([[versao, nova].sort(), [nova]]);
    await pedir(lider, 'DELETE', `/igrejas/${igreja}/musicas/${m.id}`);
  });

  it('qualquer membro acha a música por um pedaço da letra; outra igreja não', async () => {
    const achar = (token: string, ig: string, trecho: string) => pedir(token, 'GET', `/igrejas/${ig}/letras/busca?trecho=${encodeURIComponent(trecho)}`);
    expect((await achar(musico, igreja, 'SEGREDO da létra')).json()).toEqual({ itens: [{ musicaId: musica, versaoId: versao, trecho: 'segredo-da-letra' }] });
    expect((await achar(musico, igreja, 'nada parecido')).json()).toEqual({ itens: [] });
    expect((await achar(musico, igreja, ' a, b ')).statusCode).toBe(400);
    expect((await achar(outro, igreja, 'segredo da letra')).statusCode).toBe(404);
    expect((await achar(outro, outraIgreja, 'segredo da letra')).json()).toEqual({ itens: [] });
  });

  it('outra igreja não lê, não salva e não apaga, e o texto não vai para a auditoria nem para a comunidade', async () => {
    expect((await pedir(outro, 'GET', url)).statusCode).toBe(404);
    const pelaMinha = url.replace(igreja, outraIgreja);
    expect((await pedir(outro, 'GET', pelaMinha)).statusCode).toBe(404);
    expect((await pedir(outro, 'PUT', pelaMinha, letra)).statusCode).toBe(404);
    expect((await pedir(outro, 'DELETE', pelaMinha)).statusCode).toBe(404);
    await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${musica}/publicacao`, { tipo: 'composicao_propria', autorizadoPor: 'Nossa banda', comprovacao: 'Somos nós', declaro: true });
    expect(JSON.stringify((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas?limite=1000`)).json())).not.toContain('segredo-da-letra');
    const { rows } = await dono.query('select depois::text from auditoria where igreja_id = $1', [igreja]);
    expect(JSON.stringify(rows)).not.toContain('segredo-da-letra');
  });

  it('as letras do culto vêm das versões do repertório', async () => {
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: '2027-01-10T19:00:00-03:00' })).json().id;
    const ver = () => pedir(musico, 'GET', `/igrejas/${igreja}/cultos/${culto}/letras`);
    expect((await ver()).json()).toEqual({ itens: [] });
    const item = { musicaId: musica, versaoId: versao };
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [item, item] });
    expect((await ver()).json().itens.map((l: { versaoId: string }) => l.versaoId)).toEqual([versao]);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/cultos/${culto}/letras`)).statusCode).toBe(404);
  });

  it('quem tem o direito pede sem conta; o revisor acha sem ver o texto, retira, e a letra não volta', async () => {
    expect((await pedir(null, 'POST', '/direitos/pedidos', { ...pedido, email: 'x' })).statusCode).toBe(400);
    expect((await pedir(null, 'POST', '/direitos/pedidos', pedido)).statusCode).toBe(201);
    await vi.waitFor(() => expect(enviador.mensagens.some((m) => m.para === `lr-${rodada}@exemplo.com` && m.texto.includes('/revisao'))).toBe(true));
    for (const caminho of ['/revisao/pedidos', '/revisao/letras?titulo=cancao']) {
      expect((await pedir(null, 'GET', caminho)).statusCode).toBe(401);
      expect((await pedir(lider, 'GET', caminho)).statusCode).toBe(403);
    }
    const fila = (await pedir(revisor, 'GET', '/revisao/pedidos')).json().itens as { id: string }[];
    const id = fila.at(-1)!.id;
    const achadas = await pedir(revisor, 'GET', `/revisao/letras?titulo=${encodeURIComponent(`CANCAO do avo ${rodada}`)}`);
    expect(achadas.json().itens).toMatchObject([{ versaoId: versao, titulo, igreja: `Letras ${rodada}`, letra: true, partituras: 0, detalheOrigem: 'Nossa banda' }]);
    expect(achadas.body).not.toContain('segredo-da-letra');

    const decisao = { versoes: [versao], motivo: 'Pedido da autora' };
    expect((await pedir(lider, 'POST', `/revisao/pedidos/${id}`, decisao)).statusCode).toBe(403);
    expect((await pedir(revisor, 'POST', `/revisao/pedidos/${id}`, decisao)).statusCode).toBe(200);
    expect((await pedir(revisor, 'POST', `/revisao/pedidos/${id}`, decisao)).statusCode).toBe(404);

    expect((await pedir(musico, 'GET', url)).json()).toMatchObject({ conteudo: null, retirada: { motivo: 'Pedido da autora' } });
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/letras`)).json().itens).toEqual([]);
    expect((await dono.query('select conteudo from versao_letras where versao_id = $1', [versao])).rows).toEqual([{ conteudo: null }]);
    expect((await pedir(lider, 'PUT', url, letra)).statusCode).toBe(409);
    expect((await pedir(lider, 'DELETE', url)).statusCode).toBe(404);
  });

  it('guarda como a letra estava antes: as 10 últimas, só da igreja, e nada fica quando ela sai', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Mudanças ${rodada}`, origemDeclarada: 'Composição', versao: { nome: 'A' } })).json();
    const v = m.versoes[0].id;
    const u = `/igrejas/${igreja}/musicas/${m.id}/versoes/${v}/letra`;
    const salvar = (token: string, conteudo: string, tom = 'G') => pedir(token, 'PUT', u, { ...letra, conteudo, tom });
    const antes = async (token = musico) => (await pedir(token, 'GET', `${u}/anteriores`)).json().itens as { conteudo: string; tom: string; por: string | null }[];
    await salvar(musico, 'texto 0');
    expect(await antes()).toEqual([]);
    await salvar(lider, 'texto 0');
    expect(await antes()).toEqual([]);
    await salvar(lider, 'texto 0', 'A');
    expect(await antes()).toMatchObject([{ conteudo: 'texto 0', tom: 'G', por: expect.any(String) }]);
    for (let n = 1; n <= 11; n += 1) await salvar(lider, `texto ${n}`);
    expect((await antes()).map((l) => l.conteudo)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => `texto ${n}`));
    expect((await pedir(outro, 'GET', `${u}/anteriores`)).statusCode).toBe(404);
    expect((await pedir(outro, 'GET', `${u.replace(igreja, outraIgreja)}/anteriores`)).json()).toEqual({ itens: [] });
    const quantas = async () => Number((await dono.query('select count(*) from versao_letras_anteriores where versao_id = $1', [v])).rows[0].count);
    expect(await quantas()).toBe(10);
    await dono.query("update versao_letras set conteudo = null, retirada_em = now(), retirada_motivo = 'pedido' where versao_id = $1", [v]);
    expect(await quantas()).toBe(0);
  });

  it('decidir sem escolher letra encerra o pedido; só a liderança apaga a letra', async () => {
    await pedir(null, 'POST', '/direitos/pedidos', { ...pedido, obra: `Outra ${rodada}` });
    const fila = (await pedir(revisor, 'GET', '/revisao/pedidos')).json().itens as { id: string; obra: string }[];
    const id = fila.find((p) => p.obra === `Outra ${rodada}`)!.id;
    expect((await pedir(revisor, 'POST', `/revisao/pedidos/${id}`, { versoes: [], motivo: 'Não achamos a obra' })).statusCode).toBe(200);
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Outra', origemDeclarada: 'Composição', versao: { nome: 'A' } })).json();
    const u = `/igrejas/${igreja}/musicas/${m.id}/versoes/${m.versoes[0].id}/letra`;
    await pedir(musico, 'PUT', u, letra);
    expect((await pedir(musico, 'DELETE', u)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', u)).statusCode).toBe(204);
    expect((await pedir(lider, 'GET', u)).statusCode).toBe(404);
  });
});
