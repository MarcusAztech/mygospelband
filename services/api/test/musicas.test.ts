import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, type Cenario } from './ajuda.js';

describe.skipIf(!temBanco)('músicas, versões e repertórios prontos', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let c: Cenario;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  let lider: string;
  let musico: string;
  let outro: string;
  let igreja: string;
  let outraIgreja: string;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  type Versao = { id: string; nome: string; principal: boolean };
  let musicaId: string;
  let versoes: Versao[];

  beforeAll(async () => {
    c = await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({
      banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000,
      buscarMusicas: async (url) => ({ ok: !url.includes('fora'), json: async () => ({ recordings: [{ title: 'Canção', 'artist-credit': [{ name: 'Banda' }], length: 200_000 }] }) }),
      buscarLink: async () => ({ ok: true, json: async () => ({ title: 'Banda - Canção', author_name: 'Banda' }) }),
    });
    fechar = async () => { await app.close(); await pool.end(); };
    lider = await logar(app, enviador, `ml-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `mm-${rodada}@exemplo.com`);
    outro = await logar(app, enviador, `mo-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Musicas ${rodada}` })).json().id;
    outraIgreja = (await pedir(outro, 'POST', '/igrejas', { nome: `Outra M ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
  });
  afterAll(async () => { await fechar?.(); });

  it('cadastro completo cria a música com a primeira versão como principal', async () => {
    const r = await pedir(musico, 'POST', `/igrejas/${igreja}/musicas`, {
      titulo: 'Nova canção', autores: ['Fulano'], tomOriginal: 'G', bpm: 72, temas: ['adoracao', 'ceia'], origemDeclarada: 'Gravação da Banda',
      versao: {
        nome: 'Ao vivo', interprete: 'Banda', tom: 'F#m', compasso: '6/8', duracaoSegundos: 312,
        links: ['https://open.spotify.com/track/abc', 'https://www.cifraclub.com.br/banda/cancao/'],
        mapa: [{ parte: 'Introdução' }, { parte: 'Refrão', vezes: 2, observacao: 'Só voz e bateria',
          cena: { cores: ['ambar', 'branco'], intensidade: 90, movimento: 'pulsar', transicaoSegundos: 0 } }],
      },
    });
    expect(r.statusCode).toBe(201);
    const m = r.json();
    musicaId = m.id;
    versoes = m.versoes;
    expect(m).toMatchObject({ camada: 'igreja', temas: ['adoracao', 'ceia'] });
    expect(m.versoes).toHaveLength(1);
    expect(m.versoes[0]).toMatchObject({
      principal: true, tom: 'F#m', compasso: '6/8',
      links: [{ servico: 'spotify', url: 'https://open.spotify.com/track/abc' }, { servico: 'cifraclub', url: 'https://www.cifraclub.com.br/banda/cancao/' }],
      mapa: [{ parte: 'Introdução', vezes: 1 }, { parte: 'Refrão', vezes: 2, observacao: 'Só voz e bateria',
        cena: { cores: ['ambar', 'branco'], intensidade: 90, movimento: 'pulsar', transicaoSegundos: 0 } }],
    });
  });

  it('recusa cena de luz com cor desconhecida ou intensidade fora da faixa', async () => {
    const com = (cena: object) => pedir(lider, 'POST', `/igrejas/${igreja}/musicas`,
      { titulo: 'Luz', origemDeclarada: 'Composição própria', versao: { nome: 'A', mapa: [{ parte: 'Verso', cena }] } });
    expect((await com({ cores: ['neon'], intensidade: 50 })).statusCode).toBe(400);
    expect((await com({ cores: ['azul'], intensidade: 120 })).statusCode).toBe(400);
    expect((await com({ cores: [], intensidade: 50 })).statusCode).toBe(400);
  });

  it('recusa tom que não existe e link que não é https', async () => {
    const base = { titulo: 'X', origemDeclarada: 'teste' };
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { ...base, tomOriginal: 'H' })).statusCode).toBe(400);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`,
      { ...base, versao: { nome: 'A', links: ['javascript:alert(1)'] } })).statusCode).toBe(400);
  });

  it('trocar a principal deixa só uma; apagar a principal passa a vez', async () => {
    const url = `/igrejas/${igreja}/musicas/${musicaId}/versoes`;
    const r = await pedir(musico, 'POST', url, { nome: 'Acústica', principal: true });
    expect(r.statusCode).toBe(201);
    expect(r.json().versoes.map((v: Versao) => [v.nome, v.principal])).toEqual([['Acústica', true], ['Ao vivo', false]]);
    const acustica = r.json().versoes[0].id;
    expect((await pedir(musico, 'DELETE', `${url}/${acustica}`)).statusCode).toBe(403);
    const apagou = await pedir(lider, 'DELETE', `${url}/${acustica}`);
    expect(apagou.json().versoes.map((v: Versao) => [v.nome, v.principal])).toEqual([['Ao vivo', true]]);
  });

  it('dois cadastros ao mesmo tempo não criam duas principais', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Corrida', origemDeclarada: 'teste' })).json();
    const url = `/igrejas/${igreja}/musicas/${m.id}/versoes`;
    const rs = await Promise.all(['A', 'B', 'C'].map((nome) => pedir(lider, 'POST', url, { nome })));
    expect(rs.map((r) => r.statusCode)).toEqual([201, 201, 201]);
    const final = (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas/${m.id}`)).json();
    expect(final.versoes).toHaveLength(3);
    expect(final.versoes.filter((v: Versao) => v.principal)).toHaveLength(1);
  });

  it('a igreja põe versão em música pública, que não muda e não aparece para outra igreja', async () => {
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${c.musicaPublica}/versoes`, { nome: 'Do nosso jeito' });
    expect(r.json().versoes).toHaveLength(1);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas/${c.musicaPublica}`)).json().versoes).toEqual([]);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${c.musicaPublica}`,
      { titulo: 'Mudada', origemDeclarada: 'teste' })).statusCode).toBe(404);
  });

  it('outra igreja não vê nem altera a música e as versões', async () => {
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas/${musicaId}`)).statusCode).toBe(404);
    expect((await pedir(outro, 'POST', `/igrejas/${outraIgreja}/musicas/${musicaId}/versoes`, { nome: 'X' })).statusCode).toBe(404);
    expect((await pedir(outro, 'PUT', `/igrejas/${outraIgreja}/musicas/${musicaId}/versoes/${versoes[0]!.id}`, { nome: 'X' })).statusCode).toBe(404);
  });

  it('repertório pronto: cria, usa no culto com a versão, altera e apaga', async () => {
    const itens = [{ musicaId, versaoId: versoes[0]!.id, tom: 'A' }, { musicaId: c.musicaPublica }];
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/repertorios`, { nome: 'Ceia', itens })).statusCode).toBe(403);
    const pronto = await pedir(lider, 'POST', `/igrejas/${igreja}/repertorios`, { nome: 'Ceia', itens });
    expect(pronto.statusCode).toBe(201);
    expect(pronto.json()).toMatchObject({ nome: 'Ceia', cultoId: null });
    expect(pronto.json().itens[0]).toMatchObject({ tom: 'A', versao: { nome: 'Ao vivo', interprete: 'Banda' } });

    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 86_400_000).toISOString() })).json();
    const noCulto = await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto.id}/repertorio`, { itens });
    // O músico ensaia com o que a versão guarda: tom de referência, compasso e duração.
    expect(noCulto.json().repertorio[0]).toMatchObject({ tom: 'A', versao: { nome: 'Ao vivo', tom: 'F#m', compasso: '6/8', duracaoSegundos: 312 } });

    const lista = (await pedir(musico, 'GET', `/igrejas/${igreja}/repertorios`)).json().itens;
    expect(lista.map((r: { cultoId: string | null }) => r.cultoId)).toEqual([null, culto.id]);

    // O repertório do culto não se altera nem apaga pela rota dos prontos.
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/repertorios/${lista[1].id}`)).statusCode).toBe(404);
    const url = `/igrejas/${igreja}/repertorios/${pronto.json().id}`;
    const alterado = await pedir(lider, 'PUT', url, { nome: 'Ceia curta', itens: [itens[0]] });
    expect(alterado.json()).toMatchObject({ nome: 'Ceia curta' });
    expect(alterado.json().itens).toHaveLength(1);
    expect((await pedir(lider, 'DELETE', url)).statusCode).toBe(204);
  });

  it('recusa versão de outra música e música em uso não é apagada', async () => {
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/repertorios`,
      { nome: 'Errado', itens: [{ musicaId: c.musicaPublica, versaoId: versoes[0]!.id }] });
    expect(r.statusCode).toBe(422);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/musicas/${musicaId}`)).statusCode).toBe(409);
  });

  it('o banco da igreja vem antes do catálogo público, mesmo com limite curto', async () => {
    const titulo = `Zzz última ${rodada}`;
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'Composição' })).statusCode).toBe(201);
    const camadas = (await pedir(musico, 'GET', `/igrejas/${igreja}/musicas?limite=1000`)).json().itens.map((m: { camada: string }) => m.camada);
    const daIgreja = camadas.lastIndexOf('igreja') + 1;
    expect(camadas.slice(0, daIgreja).every((x: string) => x === 'igreja')).toBe(true);
    expect(camadas.length).toBeGreaterThan(daIgreja);
    const curta = (await pedir(musico, 'GET', `/igrejas/${igreja}/musicas?limite=${daIgreja}`)).json().itens;
    expect(curta.at(-1).titulo).toBe(titulo);
  });

  it('diz quando a igreja tocou a música, sem contar ensaio nem o que outra igreja tocou', async () => {
    const nova = async (token: string, ig: string) =>
      (await pedir(token, 'POST', `/igrejas/${ig}/musicas`, { titulo: `Uso ${rodada}`, origemDeclarada: 'Composição' })).json();
    const m = await nova(lider, igreja);
    expect(m.uso).toEqual({ ultimaVez: null, ultimoTom: null, proximaVez: null, vezesRecentes: 0 });
    const data = (dias: number) => new Date(Date.now() + dias * 864e5).toISOString();
    const tocar = async (token: string, ig: string, musica: string, quando: string, tons: string[], tipo = 'culto') => {
      const culto = (await pedir(token, 'POST', `/igrejas/${ig}/cultos`, { data: quando, tipo })).json();
      const r = await pedir(token, 'PUT', `/igrejas/${ig}/cultos/${culto.id}/repertorio`, { itens: tons.map((tom) => ({ musicaId: musica, tom })) });
      expect(r.statusCode).toBeLessThan(300);
    };
    const [ultima, proxima] = [data(-10), data(5)];
    await tocar(lider, igreja, m.id, data(-300), ['C']);
    await tocar(lider, igreja, m.id, data(-40), ['G']);
    await tocar(lider, igreja, m.id, ultima, ['A', 'B']); // repetida no mesmo culto conta uma vez
    await tocar(lider, igreja, m.id, data(-1), ['D'], 'ensaio');
    await tocar(lider, igreja, m.id, proxima, ['E']);
    await tocar(lider, igreja, m.id, data(12), ['E']);
    const uso = { ultimaVez: ultima, ultimoTom: 'A', proximaVez: proxima, vezesRecentes: 2 };
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/musicas/${m.id}`)).json().uso).toEqual(uso);
    const lista = (await pedir(musico, 'GET', `/igrejas/${igreja}/musicas?limite=1000`)).json().itens;
    expect(lista.find((x: { id: string }) => x.id === m.id).uso).toEqual(uso);

    // Música pública tocada por outra igreja: esta não fica sabendo.
    const publica = lista.find((x: { camada: string }) => x.camada === 'nosso' || x.camada === 'comunidade');
    await tocar(outro, outraIgreja, publica.id, data(-3), ['F']);
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas/${publica.id}`)).json().uso.ultimoTom).toBe('F');
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/musicas/${publica.id}`)).json().uso).toEqual(publica.uso);
    const semLogin = (await app.inject({ method: 'GET', url: '/v1/musicas' })).json().itens;
    expect(semLogin.every((x: object) => !('uso' in x))).toBe(true);
  });

  it('relatório: conta por culto, do mais tocado para o menos, sem ensaio, futuro nem outra igreja', async () => {
    const ig = (await pedir(outro, 'POST', '/igrejas', { nome: `Relatório ${rodada}` })).json().id;
    const nova = async (titulo: string, autores: string[] = []) => (await pedir(outro, 'POST', `/igrejas/${ig}/musicas`, { titulo, autores, origemDeclarada: 'Composição' })).json().id;
    const [a, b, d] = [await nova('A', ['Fulana']), await nova('B'), await nova('D')];
    const quando = (dias: number) => new Date(Date.now() + dias * 864e5).toISOString();
    const tocar = async (data: string, itens: [string, string][], tipo = 'culto') => {
      const culto = (await pedir(outro, 'POST', `/igrejas/${ig}/cultos`, { data, tipo, ...(tipo === 'evento' ? { titulo: 'Festa' } : {}) })).json();
      expect((await pedir(outro, 'PUT', `/igrejas/${ig}/cultos/${culto.id}/repertorio`, { itens: itens.map(([musicaId, tom]) => ({ musicaId, tom })) })).statusCode).toBeLessThan(300);
    };
    const ultima = quando(-2);
    await tocar(quando(-20), [[a, 'G'], [b, 'C']]);
    await tocar(ultima, [[b, 'D'], [b, 'E']], 'evento');
    await tocar(quando(-100), [[a, 'G']]);
    await tocar(quando(-1), [[d, 'G']], 'ensaio');
    await tocar(quando(3), [[d, 'G']]);
    const r = await pedir(outro, 'GET', `/igrejas/${ig}/relatorio-musicas?dias=30`);
    expect(r.statusCode).toBe(200);
    expect(r.json().cultos).toBe(2);
    expect(r.json().musicas).toMatchObject([
      { titulo: 'B', vezes: 2, ultimaVez: ultima, ultimoTom: 'D' }, { titulo: 'A', autores: ['Fulana'], vezes: 1, ultimoTom: 'G' },
    ]);
    expect((await pedir(outro, 'GET', `/igrejas/${ig}/relatorio-musicas?dias=365`)).json().musicas.map((m: { vezes: number }) => m.vezes)).toEqual([2, 2]);
    expect((await pedir(lider, 'GET', `/igrejas/${ig}/relatorio-musicas`)).statusCode).toBe(404);

    const vezes = async (token: string, igr: string, id: string) => (await pedir(token, 'GET', `/igrejas/${igr}/musicas/${id}/vezes`)).json().itens;
    expect((await vezes(outro, ig, b)).map((v: { tom: string }) => v.tom)).toEqual(['D', 'E', 'C']);
    expect((await vezes(outro, ig, b))[0]).toMatchObject({ data: ultima, titulo: 'Festa', versao: null, canta: null });
    // O ensaio fica de fora e o culto marcado aparece.
    expect(await vezes(outro, ig, d)).toHaveLength(1);
    expect(await vezes(lider, igreja, b)).toEqual([]);
  });

  it('o lote traz todas as versões de cada música, e a primeira é a principal', async () => {
    const comVarias = await pedir(musico, 'POST', `/igrejas/${igreja}/musicas/lote`, { itens: [{ titulo: `Com versões ${rodada}`, origemDeclarada: 'Composição da igreja', versao: { nome: 'Original', tom: 'G' }, outrasVersoes: [{ nome: 'Ana', tom: 'B' }, { nome: 'Beto', tom: 'D' }] }] });
    expect(comVarias.statusCode).toBe(201);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/musicas/${comVarias.json().ids[0]}`)).json().versoes.map((v: { nome: string; tom: string; principal: boolean }) => [v.nome, v.tom, v.principal]))
      .toEqual([['Original', 'G', true], ['Ana', 'B', false], ['Beto', 'D', false]]);
  });

  it('cadastra a lista inteira de uma vez, com uma linha no histórico; com um item errado, nada entra', async () => {
    const titulos = async (token: string, ig: string) =>
      (await pedir(token, 'GET', `/igrejas/${ig}/musicas?limite=1000`)).json().itens.map((m: { titulo: string }) => m.titulo) as string[];
    const item = (n: number, extra = {}) => ({ titulo: `Lote ${n} ${rodada}`, origemDeclarada: 'Composição da igreja', ...extra });
    const errado = await pedir(musico, 'POST', `/igrejas/${igreja}/musicas/lote`, { itens: [item(1), item(2, { origemDeclarada: '' })] });
    expect(errado.statusCode).toBe(400);
    expect(await titulos(lider, igreja)).not.toContain(`Lote 1 ${rodada}`);

    const certo = await pedir(musico, 'POST', `/igrejas/${igreja}/musicas/lote`, { itens: [item(1), item(2, { versao: { nome: 'Banda', interprete: 'Banda', tom: 'F#m', bpm: 70 } })] });
    expect(certo.statusCode).toBe(201);
    const { ids } = certo.json();
    expect(ids).toHaveLength(2);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/musicas/${ids[1]}`)).json())
      .toMatchObject({ camada: 'igreja', versoes: [{ interprete: 'Banda', tom: 'F#m', bpm: 70, principal: true, daIgreja: true }] });
    expect(await titulos(outro, outraIgreja)).not.toContain(`Lote 1 ${rodada}`);
    expect((await pedir(outro, 'POST', `/igrejas/${igreja}/musicas/lote`, { itens: [item(3)] })).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/lote`, { itens: Array.from({ length: 301 }, (_, n) => item(n)) })).statusCode).toBe(400);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/lote`, { itens: Array.from({ length: 300 }, (_, n) => item(100 + n)) })).statusCode).toBe(201);
    const historico = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((h: { frase: string }) => h.frase);
    expect(historico.slice(0, 2)).toEqual(['cadastrou 300 músicas de uma vez', 'cadastrou 2 músicas de uma vez']);
  });

  it('marca o momento do culto de várias músicas, sem mexer nos outros momentos nem fora da igreja', async () => {
    const criar = async (quem: string, ig: string, titulo: string, temas: string[]) =>
      (await pedir(quem, 'POST', `/igrejas/${ig}/musicas`, { titulo: `${titulo} ${rodada}`, origemDeclarada: 'Composição', temas })).json().id as string;
    const a = await criar(lider, igreja, 'Momento A', ['natal']);
    const b = await criar(lider, igreja, 'Momento B', ['ceia', 'cruz']);
    const alheia = await criar(outro, outraIgreja, 'Momento alheia', []);
    const url = `/igrejas/${igreja}/musicas/momentos`;
    const temas = async (quem: string, ig: string, id: string) => (await pedir(quem, 'GET', `/igrejas/${ig}/musicas/${id}`)).json().temas;
    const mudancas = [{ tema: 'ceia', por: [a, b, alheia] }, { tema: 'cruz', tirar: [a, b] }];

    const r = await pedir(musico, 'PUT', url, { mudancas });
    expect([r.statusCode, r.json()]).toEqual([200, { mudaram: 2 }]);
    expect(await temas(lider, igreja, a)).toEqual(['natal', 'ceia']);
    expect(await temas(lider, igreja, b)).toEqual(['ceia']);
    expect(await temas(outro, outraIgreja, alheia)).toEqual([]);
    // De novo não muda nada nem enche o histórico.
    expect((await pedir(musico, 'PUT', url, { mudancas })).json()).toEqual({ mudaram: 0 });
    const frases = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((h: { frase: string }) => h.frase);
    expect(frases.filter((f: string) => f.includes('momento do culto'))).toEqual(['mudou o momento do culto de 2 músicas']);

    expect((await pedir(outro, 'PUT', url, { mudancas })).statusCode).toBe(404);
    expect((await pedir(lider, 'PUT', url, { mudancas: [{ tema: 'inventado', por: [a] }] })).statusCode).toBe(400);
  });

  it('músico sugere, a liderança vê e dispensa, e a sugestão some quando a música entra num culto', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Pedida ${rodada}`, origemDeclarada: 'Composição' })).json();
    expect(m.sugestao).toBeNull();
    const url = `/igrejas/${igreja}/musicas/${m.id}/sugestao`;
    const ver = async () => (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas/${m.id}`)).json().sugestao;
    const feita = (await pedir(musico, 'PUT', url, { recado: '  Para a ceia ' })).json().sugestao;
    expect(feita).toMatchObject({ minha: true, por: [{ recado: 'Para a ceia' }] });
    expect(await ver()).toMatchObject({ minha: false, por: [{ recado: 'Para a ceia' }] });
    // De novo não soma: troca o recado.
    expect((await pedir(musico, 'PUT', url, {})).json().sugestao.por).toEqual([{ nome: feita.por[0].nome, recado: null }]);
    expect((await pedir(lider, 'PUT', url, {})).json().sugestao.por).toHaveLength(2);

    // Cada um tira só a sua; dispensar todas é da liderança; outra igreja nem vê.
    expect((await pedir(musico, 'DELETE', `${url}?todas=1`)).statusCode).toBe(403);
    expect((await pedir(outro, 'PUT', url, {})).statusCode).toBe(404);
    expect((await pedir(outro, 'PUT', `/igrejas/${outraIgreja}/musicas/${m.id}/sugestao`, {})).statusCode).toBe(404);
    expect((await pedir(musico, 'DELETE', url)).json().sugestao).toMatchObject({ minha: false, por: [{}] });
    expect((await pedir(lider, 'DELETE', `${url}?todas=1`)).json().sugestao).toBeNull();

    // Culto antigo não atende o pedido; ensaio também não; culto por vir atende.
    await pedir(musico, 'PUT', url, {});
    const marcar = async (dias: number, tipo: string) => {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + dias * 864e5).toISOString(), tipo })).json();
      await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto.id}/repertorio`, { itens: [{ musicaId: m.id }] });
    };
    await marcar(-7, 'culto');
    await marcar(2, 'ensaio');
    expect((await ver()).por).toHaveLength(1);
    await marcar(7, 'culto');
    expect(await ver()).toBeNull();
  });

  it('a liderança guarda ou marca como aprendendo, só na própria igreja', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Situação ${rodada}`, origemDeclarada: 'Composição' })).json();
    expect(m.situacao).toBeNull();
    const por = (quem: string, ig: string, id: string, situacao: unknown) => pedir(quem, 'PUT', `/igrejas/${ig}/musicas/${id}/situacao`, { situacao });
    expect((await por(lider, igreja, m.id, 'aprendendo')).json().situacao).toBe('aprendendo');
    expect((await por(lider, igreja, m.id, 'guardada')).json().situacao).toBe('guardada');
    expect((await por(lider, igreja, m.id, 'outra')).statusCode).toBe(400);
    expect((await por(outro, outraIgreja, m.id, 'guardada')).statusCode).toBe(404);
    expect((await por(lider, igreja, m.id, null)).json().situacao).toBeNull();
    // Música do catálogo público: cada igreja tem a sua situação.
    const [publica] = (await app.inject({ url: '/v1/musicas?limite=1' })).json().itens;
    expect((await por(lider, igreja, publica.id, 'guardada')).json().situacao).toBe('guardada');
    expect((await pedir(outro, 'GET', `/igrejas/${outraIgreja}/musicas/${publica.id}`)).json().situacao).toBeNull();
    await por(lider, igreja, publica.id, null);
  });

  it('guarda o recado da música só naquele repertório', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Com recado ${rodada}`, origemDeclarada: 'Composição' })).json();
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 9 * 864e5).toISOString() })).json();
    const marcar = (recado: unknown) => pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto.id}/repertorio`, { itens: [{ musicaId: m.id, recado }] });
    // Quebra de linha viraria outra linha na mensagem do grupo.
    expect((await marcar(' Começa só com voz\n e  emenda ')).json().repertorio[0].recado).toBe('Começa só com voz e emenda');
    expect((await marcar('x'.repeat(201))).statusCode).toBe(400);
    expect((await marcar('  ')).json().repertorio[0].recado).toBeNull();
    // Repertório pronto também guarda.
    const pronto = await pedir(lider, 'POST', `/igrejas/${igreja}/repertorios`, { nome: 'Com recado', itens: [{ musicaId: m.id, recado: 'Sem bateria' }] });
    expect(pronto.json().itens[0].recado).toBe('Sem bateria');
  });

  it('guarda o arranjo só naquele repertório, sem mexer na versão', async () => {
    const mapa = [{ parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 1, compassos: 8 }];
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Com arranjo ${rodada}`, origemDeclarada: 'Composição', versao: { nome: 'Original', bpm: 80, duracaoSegundos: 300, mapa } })).json();
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 9 * 864e5).toISOString() })).json();
    const url = `/igrejas/${igreja}/cultos/${culto.id}/repertorio`;
    const versaoId = m.versoes[0].id;
    const marcar = async (item: object) => (await pedir(lider, 'PUT', url, { itens: [{ musicaId: m.id, versaoId, ...item }] })).json().repertorio[0];
    const arranjo = [{ parte: 'Refrão', vezes: 3, compassos: 8 }, { parte: 'Verso', vezes: 1, compassos: 8 }];
    // A duração da gravação não vale para outra ordem: o tempo sai dos compassos.
    expect(await marcar({ arranjo })).toMatchObject({ arranjo, versao: { id: versaoId, mapa: arranjo, duracaoSegundos: null } });
    const semContar = [{ parte: 'Refrão', vezes: 2 }];
    expect((await marcar({ arranjo: semContar })).versao).toMatchObject({ mapa: semContar, duracaoSegundos: 300 });
    for (const nenhum of [null, []]) {
      const item = await marcar({ arranjo: nenhum });
      expect(item).not.toHaveProperty('arranjo');
      expect(item.versao).toMatchObject({ mapa, duracaoSegundos: 300 });
    }
    expect(await marcar({ versaoId: null, arranjo })).not.toHaveProperty('arranjo');
    expect((await pedir(lider, 'PUT', url, { itens: [{ musicaId: m.id, versaoId, arranjo: [{ parte: '', vezes: 1 }] }] })).statusCode).toBe(400);
    // A letra do culto vem nessa ordem; a guardada na versão, não.
    const conteudo = '[Verso]\nG\num verso\n\n[Refrão]\nC\num refrão';
    const letra = `/igrejas/${igreja}/musicas/${m.id}/versoes/${versaoId}/letra`;
    await pedir(lider, 'PUT', letra, { conteudo, tom: 'G', origem: 'composicao_propria', detalheOrigem: 'Nossa banda', declaro: true });
    const doCulto = async () => (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto.id}/letras`)).json().itens;
    await marcar({ arranjo });
    expect(await doCulto()).toMatchObject([{ versaoId, conteudo: '[Refrão 3x]\nC\num refrão\n\n[Verso]\nG\num verso' }]);
    expect((await pedir(lider, 'GET', letra)).json().conteudo).toBe(conteudo);
    // O tom sobe naquela parte e dali em diante.
    await marcar({ arranjo: [arranjo[1], { ...arranjo[0], mudaTom: 2 }] });
    expect(await doCulto()).toMatchObject([{ conteudo: '[Verso]\nG\num verso\n\n[Refrão 3x]\nD\num refrão' }]);
    // Com o tom do culto, a letra já vem nele, e cada parte escrita do jeito do seu.
    await marcar({ tom: 'D', arranjo: [arranjo[1], { ...arranjo[0], mudaTom: 3 }] });
    expect(await doCulto()).toMatchObject([{ tom: 'D', conteudo: '[Verso]\nD\num verso\n\n[Refrão 3x]\nBb\num refrão' }]);
    await marcar({ arranjo });
    await pedir(lider, 'PUT', url, { itens: [{ musicaId: m.id, versaoId, arranjo }, { musicaId: m.id, versaoId }] });
    expect(await doCulto()).toMatchObject([{ conteudo }]);
    // Duplicar o encontro leva o arranjo.
    await marcar({ arranjo });
    const copia = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto.id}/duplicar`, { data: new Date(Date.now() + 16 * 864e5).toISOString() })).json();
    expect(copia.culto.repertorio[0].arranjo).toEqual(arranjo);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/musicas`)).json().itens.find((x: { id: string }) => x.id === m.id).versoes[0].mapa).toEqual(mapa);
  });

  it('guarda quem canta e lembra o tom de cada pessoa', async () => {
    const m = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Cantada ${rodada}`, origemDeclarada: 'Composição' })).json();
    expect(m.tons).toEqual([]);
    const { itens: membros } = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json();
    const [ana, beto] = membros as { id: string; nome: string }[];
    const marcar = async (dias: number, item: object) => {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + dias * 864e5).toISOString() })).json();
      return pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto.id}/repertorio`, { itens: [{ musicaId: m.id, ...item }] });
    };
    const novo = await marcar(-3, { tom: 'A', cantaId: ana!.id });
    expect(novo.json().repertorio[0].canta).toEqual({ id: ana!.id, nome: ana!.nome });
    await marcar(-30, { tom: 'G', cantaId: ana!.id });
    await marcar(-10, { tom: 'D', cantaId: beto!.id });
    await marcar(-1, { cantaId: beto!.id });
    expect((await marcar(-2, { tom: 'E' })).json().repertorio[0].canta).toBeNull();
    const { tons } = (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas/${m.id}`)).json();
    expect(tons).toHaveLength(2);
    expect(tons).toEqual(expect.arrayContaining([{ membroId: ana!.id, tom: 'A' }, { membroId: beto!.id, tom: 'D' }]));
    // Pessoa de outra igreja não entra.
    const { itens: deFora } = (await pedir(outro, 'GET', `/igrejas/${outraIgreja}/membros`)).json();
    expect((await marcar(5, { cantaId: deFora[0].id })).statusCode).toBe(422);
  });

  it('a liderança junta músicas repetidas sem perder versão, repertório nem treino', async () => {
    const criar = async (extra: object) =>
      (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Repetida ${rodada}`, origemDeclarada: 'Composição', ...extra })).json();
    const fica = await criar({ temas: ['ceia'], versao: { nome: 'Ao vivo', tom: 'G' } });
    const repetida = await criar({ autores: ['Fulana'], bpm: 72, temas: ['adoracao'], versao: { nome: 'Estúdio', tom: 'D' } });
    const versaoId = repetida.versoes[0].id;
    const montar = async (itens: object[]) => {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 9 * 864e5).toISOString() })).json();
      expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto.id}/repertorio`, { itens })).statusCode).toBe(200);
      return culto.id as string;
    };
    const so = await montar([{ musicaId: repetida.id, versaoId, tom: 'E' }]);
    const duas = await montar([{ musicaId: fica.id }, { musicaId: repetida.id }]);
    const letra = (id: string) => `/igrejas/${igreja}/musicas/${id}/versoes/${versaoId}/letra`;
    expect((await pedir(musico, 'PUT', letra(repetida.id), { conteudo: 'Verso de teste', origem: 'composicao_propria', detalheOrigem: 'Fulana', declaro: true })).statusCode).toBe(200);
    // O músico marcou só a repetida; a líder marcou as duas, e vale o que ela disse na que fica.
    await pedir(musico, 'PUT', `/igrejas/${igreja}/musicas/${repetida.id}/preparo`, { estado: 'pronta' });
    await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${repetida.id}/preparo`, { estado: 'pronta' });
    await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${fica.id}/preparo`, { estado: 'treinando' });

    // Os treinos são de cada um, e a líder que junta não os vê.
    const treinos = (id: string) => `/igrejas/${igreja}/musicas/${id}/treinos`;
    const treino = { instrumento: 'baixo', inteira: false, bpm: 72 };
    expect((await pedir(musico, 'POST', treinos(fica.id), { ...treino, nota: 60 })).statusCode).toBe(201);
    expect((await pedir(musico, 'POST', treinos(repetida.id), { ...treino, nota: 80 })).statusCode).toBe(201);

    const url = `/igrejas/${igreja}/musicas/${fica.id}/juntar`;
    expect((await pedir(musico, 'POST', url, { repetidaId: repetida.id })).statusCode).toBe(403);
    expect((await pedir(lider, 'POST', url, { repetidaId: fica.id })).statusCode).toBe(404);
    const alheia = (await pedir(outro, 'POST', `/igrejas/${outraIgreja}/musicas`, { titulo: 'Alheia', origemDeclarada: 'Composição' })).json();
    expect((await pedir(lider, 'POST', url, { repetidaId: alheia.id })).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${alheia.id}/juntar`, { repetidaId: repetida.id })).statusCode).toBe(404);

    const r = await pedir(lider, 'POST', url, { repetidaId: repetida.id });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ id: fica.id, autores: ['Fulana'], bpm: 72, temas: ['ceia', 'adoracao'] });
    expect(r.json().versoes.map((v: Versao) => [v.nome, v.principal])).toEqual([['Ao vivo', true], ['Estúdio', false]]);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/musicas/${repetida.id}`)).statusCode).toBe(404);
    expect((await pedir(musico, 'GET', treinos(fica.id))).json().itens.map((t: { nota: number }) => t.nota)).toEqual([80, 60]);
    expect((await pedir(lider, 'GET', treinos(fica.id))).json().itens).toEqual([]);
    const cultos = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens as { id: string; repertorio: object[] }[];
    const doCulto = (id: string) => cultos.find((x) => x.id === id)!.repertorio;
    expect(doCulto(so)).toMatchObject([{ musicaId: fica.id, tom: 'E', versao: { id: versaoId } }]);
    expect(doCulto(duas)).toMatchObject([{ musicaId: fica.id }]);
    expect((await pedir(lider, 'GET', letra(fica.id))).json()).toMatchObject({ conteudo: 'Verso de teste', musicaId: fica.id });
    const preparo = async (token: string) => (await pedir(token, 'GET', `/igrejas/${igreja}/cultos/${so}/prontidao`)).body;
    const { itens: membros } = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json();
    for (const m of membros) await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${so}/escala`, { membroId: m.id, funcao: 'Voz' });
    expect(await preparo(musico)).toContain('"estado":"pronta"');
    expect(await preparo(lider)).toContain('"estado":"treinando"');
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((h: { frase: string }) => h.frase))
      .toContain(`juntou o cadastro repetido da música “Repetida ${rodada}”`);
  });

  it('ao juntar, as sugestões da repetida passam para a que fica', async () => {
    const criar = async () => (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Pedida ${rodada}`, origemDeclarada: 'Composição' })).json().id as string;
    const [fica, repetida] = [await criar(), await criar()];
    const sugerir = async (token: string, id: string, recado: string) =>
      expect((await pedir(token, 'PUT', `/igrejas/${igreja}/musicas/${id}/sugestao`, { recado })).statusCode).toBe(200);
    await sugerir(musico, repetida, 'da repetida');
    // A líder sugeriu as duas: vale a que ela fez na que fica.
    await sugerir(lider, repetida, 'some');
    await sugerir(lider, fica, 'da que fica');
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${fica}/juntar`, { repetidaId: repetida });
    expect(r.json().sugestao.por.map((p: { recado: string }) => p.recado).sort()).toEqual(['da que fica', 'da repetida']);
  });

  it('a anotação é só de quem escreveu, e segue a música quando a liderança junta as repetidas', async () => {
    const criar = async () => (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Anotada ${rodada}`, origemDeclarada: 'Composição' })).json().id as string;
    const [fica, repetida] = [await criar(), await criar()];
    const anotar = (token: string, id: string, texto: string, ig = igreja) => pedir(token, 'PUT', `/igrejas/${ig}/musicas/${id}/anotacao`, { texto });
    const minhas = async (token: string) => (await pedir(token, 'GET', `/igrejas/${igreja}/anotacoes`)).json().itens;
    expect((await anotar(musico, repetida, ' Capo na 2 ')).json()).toEqual({ musicaId: repetida, texto: 'Capo na 2' });
    expect(await minhas(lider)).toEqual([]);
    expect((await pedir(outro, 'GET', `/igrejas/${igreja}/anotacoes`)).statusCode).toBe(404);
    expect((await anotar(outro, repetida, 'oi', outraIgreja)).statusCode).toBe(404);
    // Não vai para o histórico da igreja.
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).body).not.toContain('Capo na 2');

    await anotar(lider, repetida, 'da repetida');
    await anotar(lider, fica, 'da que fica');
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${fica}/juntar`, { repetidaId: repetida })).statusCode).toBe(200);
    expect(await minhas(musico)).toEqual([{ musicaId: fica, texto: 'Capo na 2' }]);
    expect(await minhas(lider)).toEqual([{ musicaId: fica, texto: 'da que fica\nda repetida' }]);

    await anotar(musico, fica, 'Capo na 3');
    expect(await minhas(musico)).toEqual([{ musicaId: fica, texto: 'Capo na 3' }]);
    await anotar(musico, fica, '  ');
    expect(await minhas(musico)).toEqual([]);
  });

  it('não junta a repetida que está publicada na comunidade, mas ela pode ser a que fica', async () => {
    const criar = async () => (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Publicada ${rodada}`, origemDeclarada: 'Composição' })).json().id;
    const [publicada, comum] = [await criar(), await criar()];
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${publicada}/publicacao`,
      { tipo: 'autor', autorizadoPor: 'Fulana', comprovacao: 'Autorização por escrito', declaro: true })).statusCode).toBe(201);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${comum}/juntar`, { repetidaId: publicada })).json().erro).toBe('publicada');
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${publicada}/juntar`, { repetidaId: comum })).statusCode).toBe(200);
  });

  it('dado inválido responde 400 no formato de erro da API, com o nome do campo', async () => {
    const link = await pedir(lider, 'GET', '/links/dados?url=abc');
    expect([link.statusCode, link.json()]).toEqual([400, { erro: 'dados_invalidos', mensagem: 'Confira o que foi preenchido: url.' }]);
    const musica = await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Sem origem' });
    expect([musica.statusCode, musica.json().erro]).toEqual([400, 'dados_invalidos']);
  });

  it('lê os dados de um link só com login', async () => {
    const url = `/links/dados?url=${encodeURIComponent('https://youtu.be/abc')}`;
    expect((await app.inject({ method: 'GET', url: `/v1${url}` })).statusCode).toBe(401);
    expect((await pedir(lider, 'GET', url)).json()).toMatchObject({ servico: 'youtube', titulo: 'Canção', interprete: 'Banda' });
  });

  it('busca gravações para o cadastro; pede login e avisa quando o serviço não responde', async () => {
    const buscar = (termo: string, auth = true) => app.inject({ method: 'GET', url: `/v1/musicas/busca?termo=${encodeURIComponent(termo)}`, headers: auth ? { authorization: `Bearer ${musico}` } : {} });
    expect((await buscar('canção', false)).statusCode).toBe(401);
    expect((await buscar('ca')).statusCode).toBe(400);
    expect((await buscar('canção')).json()).toEqual({ itens: [{ titulo: 'Canção', interprete: 'Banda', versao: null, duracaoSegundos: 200 }] });
    expect((await buscar('fora do ar')).statusCode).toBe(503);
  });
});
