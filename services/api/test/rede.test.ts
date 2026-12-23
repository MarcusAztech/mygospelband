import { randomUUID } from 'node:crypto';
import { faixaDeDistancia, lerReais, nomeCurto, taxaDaContratacao } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { arredondarPosicao, buscarCidades, cidadeMaisPerto, cidadePorId } from '../src/conteudo/cidades.js';
import { comContexto, criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorPushMemoria } from '../src/servicos/push.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('regras da rede', () => {
  it('taxa: 10% para quem não assina, o menor valor para quem assina, nada no voluntário', () => {
    expect(['individual', 'grupo', 'essencial', 'plus', 'premium', 'enterprise'].map((p) => taxaDaContratacao(p, 200_00))).toEqual([1000, 800, 600, 500, 300, 200]);
    // Em cachê baixo, quem assina nunca paga mais que quem não assina.
    expect([50_00, 100_00, 100_10].map((v) => taxaDaContratacao('individual', v))).toEqual([500, 1000, 1000]);
    expect(taxaDaContratacao(null, 155_55)).toBe(1556);
    expect(taxaDaContratacao('plus', null)).toBe(0);
  });
  it('encurta o nome, põe a distância em faixas e lê valor em reais', () => {
    expect([nomeCurto('Ana Paula de souza'), nomeCurto(' Bia ')]).toEqual(['Ana S.', 'Bia']);
    expect([0, 3, 10, 26, 180].map(faixaDeDistancia)).toEqual([2, 5, 10, 50, 200]);
    expect(['150', 'R$ 1.234,5', '80,50', '1.5', 'abc', ''].map(lerReais)).toEqual([15000, 123450, 8050, null, null, null]);
  });
  it('acha cidades sem acento, com o estado, e a mais perto', () => {
    expect(buscarCidades('sao paulo')[0]).toEqual({ id: 3550308, nome: 'São Paulo', uf: 'SP' });
    expect(buscarCidades('bom jesus go').map((c) => c.uf)).toContain('GO');
    expect(buscarCidades('bom jesus rs').every((c) => c.uf === 'RS')).toBe(true);
    expect(buscarCidades('x')).toEqual([]);
    expect(cidadeMaisPerto({ lat: -22.9, lon: -47.06 }).nome).toBe('Campinas');
  });
  it('dois lugares do mesmo quadrado viram o mesmo ponto', () => {
    expect(arredondarPosicao({ lat: -23.5612, lon: -46.6561 })).toEqual(arredondarPosicao({ lat: -23.5679, lon: -46.6502 }));
  });
});

describe.skipIf(!temBanco)('rede de músicos', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: ReturnType<typeof criarBanco>['banco'];
  let dono: pg.Client;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const push = new EnviadorPushMemoria();
  const rodada = randomUUID().slice(0, 8);
  // Cada rodada usa uma cidade sorteada do interior, para não achar perfis de rodadas antigas.
  const cidadeId = [1200013, 1100015, 1400050, 1600055, 1700251, 2100055, 2200053, 1300029, 5100102, 5000203][Math.floor(Math.random() * 10)]!;
  type Conta = { token: string; id: string };
  const pedir = (c: Conta, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${c.token}` }, ...(payload ? { payload } : {}) });
  const conta = async (nome: string, nascimento: string | null = '1990-05-10'): Promise<Conta> => {
    const token = await logar(app, enviador, `rede-${nome.split(' ')[0]!.toLowerCase()}-${rodada}@exemplo.com`);
    const c = { token, id: '' };
    await pedir(c, 'PUT', '/eu/nome', { nome });
    c.id = (await pedir(c, 'GET', '/eu')).json().usuario.id;
    if (nascimento) expect((await pedir(c, 'PUT', '/rede/idade', { nascimento })).statusCode).toBe(200);
    await pedir(c, 'POST', '/eu/push', { endpoint: `https://fcm.googleapis.com/fcm/send/${c.id}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } });
    return c;
  };
  const perfil = (mais: object = {}) => ({
    visivel: true, sobre: 'Toco há 10 anos.', instrumentos: ['bateria'], cidadeId, raioKm: 50, aceita: 'os_dois', veiculo: true, instrumentoProprio: false, ...mais,
  });
  const buscar = async (c: Conta, mais: object = {}) => (await pedir(c, 'POST', '/rede/buscar', { onde: { cidadeId }, raioKm: 50, ...mais })).json().itens as { usuarioId: string; [k: string]: unknown }[];
  const acha = async (c: Conta, alvo: Conta, mais: object = {}) => (await buscar(c, mais)).some((m) => m.usuarioId === alvo.id);
  const daqui = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();
  const convidar = (de: Conta, para: Conta, mais: object = {}) =>
    pedir(de, 'POST', '/rede/convites', { paraId: para.id, instrumento: 'bateria', quando: daqui(5), local: 'Rua das Flores, 10', valorCentavos: 200_00, ...mais });
  const recebeu = async (c: Conta) => { await new Promise((ok) => setTimeout(ok, 60)); return push.enviados.filter((e) => e.endpoint.endsWith(c.id)).map((e) => e.carga); };

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, push: { enviador: push } });
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    fechar = async () => { await app.close(); await b.pool.end(); await dono.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('só maior de 18 usa, e a data só se diz uma vez', async () => {
    const semData = await conta('Sem Data', null);
    expect((await pedir(semData, 'GET', '/rede/eu')).json()).toEqual({ acesso: 'falta_idade', perfil: null });
    expect((await pedir(semData, 'PUT', '/rede/eu', perfil())).statusCode).toBe(403);
    const jovem = await conta('Jovem Silva', `${new Date().getFullYear() - 17}-01-02`);
    expect((await pedir(jovem, 'GET', '/rede/eu')).json().acesso).toBe('menor');
    expect((await pedir(jovem, 'PUT', '/rede/idade', { nascimento: '1980-01-01' })).statusCode).toBe(409);
    expect((await pedir(jovem, 'POST', '/rede/buscar', { onde: { cidadeId } })).statusCode).toBe(403);
    // Nem pelo banco, com a rota errada.
    await expect(comContexto(banco, { usuarioId: jovem.id }, (tx) => tx.execute(sql`insert into rede_perfis (usuario_id, visivel, instrumentos, cidade_id, lat, lon, raio_km, aceita)
      values (${jovem.id}, true, '{bateria}', ${cidadeId}, 0, 0, 10, 'cache')`))).rejects.toThrow();
  });

  it('a busca respeita filtros, visibilidade e distância, e não entrega dados pessoais', async () => {
    const [ana, beto] = [await conta('Ana Lima'), await conta('Beto Carlos Souza')];
    expect((await pedir(beto, 'PUT', '/rede/eu', perfil({ visivel: false }))).statusCode).toBe(200);
    expect(await acha(ana, beto)).toBe(false);
    const c = cidadePorId(cidadeId)!;
    const salvo = await pedir(beto, 'PUT', '/rede/eu', perfil({
      aceita: 'cache', cacheMinimoCentavos: 150_00, whatsapp: '(11) 98888-7777', video: 'https://youtu.be/abc', posicao: { lat: c.lat + 0.1234, lon: c.lon },
    }));
    expect(salvo.json().perfil).toMatchObject({ lugar: 'aproximado', whatsapp: '11988887777' });
    expect(salvo.body).not.toMatch(/"lat"|"lon"/);
    const achado = (await buscar(ana)).find((m) => m.usuarioId === beto.id)!;
    expect(achado).toMatchObject({ nome: 'Beto S.', ateKm: 15, cacheMinimoCentavos: 150_00, conviteId: null });
    expect(JSON.stringify(achado)).not.toMatch(/98888|exemplo\.com|1990|Carlos|Souza|"lat"/);
    expect(await acha(ana, beto, { instrumento: 'voz' })).toBe(false);
    expect(await acha(ana, beto, { aceita: 'voluntario' })).toBe(false);
    expect(await acha(ana, beto, { cacheMaximoCentavos: 100_00 })).toBe(false);
    expect(await acha(ana, beto, { instrumentoProprio: true })).toBe(false);
    expect(await acha(ana, beto, { instrumento: 'bateria', aceita: 'cache', veiculo: true, cacheMaximoCentavos: 200_00 })).toBe(true);
    expect(await acha(ana, beto, { raioKm: 10 })).toBe(false);
    // Salvar sem mandar o lugar mantém; trocar de cidade volta para o centro dela.
    expect((await pedir(beto, 'PUT', '/rede/eu', perfil({ raioKm: 10 }))).json().perfil.lugar).toBe('aproximado');
    expect(await acha(ana, beto)).toBe(false);
    expect((await pedir(beto, 'PUT', '/rede/eu', perfil({ cidadeId: 3550308 }))).json().perfil.lugar).toBe('cidade');
    expect((await pedir(beto, 'PUT', '/rede/eu', perfil({ cidadeId: 1 }))).statusCode).toBe(400);
    expect((await pedir(beto, 'PUT', '/rede/eu', perfil({ video: 'https://golpe.exemplo/x' }))).statusCode).toBe(400);
    // O perfil dos outros não sai direto da tabela.
    const { rows } = await comContexto(banco, { usuarioId: ana.id }, (tx) => tx.execute(sql`select * from rede_perfis`));
    expect(rows).toEqual([]);
  });

  it('convite com cachê: valor vai e volta, aceite libera nome e WhatsApp, terceiros não veem', async () => {
    const [caio, duda, eva] = [await conta('Caio Reis'), await conta('Duda Alves Melo'), await conta('Eva Nunes')];
    await pedir(duda, 'PUT', '/rede/eu', perfil({ whatsapp: '11977776666' }));
    push.enviados.length = 0;
    const quando = daqui(5);
    const c = await convidar(caio, duda, { quando });
    expect(c.statusCode).toBe(201);
    expect(c.json()).toMatchObject({ sentido: 'enviado', situacao: 'aberto', minhaVez: false, outro: { nome: 'Duda M.', whatsapp: null }, taxa: { centavos: 20_00, cobrada: false } });
    expect((await recebeu(duda))[0]).toMatchObject({ titulo: 'Convite para tocar', url: `/rede/convite/${c.json().id}` });
    expect((await convidar(caio, duda, { quando })).json().erro).toBe('ja_convidou');
    expect((await convidar(caio, eva)).json().erro).toBe('indisponivel');
    expect((await convidar(caio, duda, { quando: daqui(-1) })).json().erro).toBe('passou');
    const url = `/rede/convites/${c.json().id}`;
    expect((await pedir(eva, 'GET', url)).statusCode).toBe(404);
    expect((await pedir(eva, 'POST', `${url}/resposta`, { acao: 'aceitar', valorCentavos: 200_00 })).statusCode).toBe(404);
    expect((await pedir(eva, 'POST', `${url}/mensagens`, { texto: 'oi' })).statusCode).toBe(404);
    const resposta = (q: Conta, corpo: object) => pedir(q, 'POST', `${url}/resposta`, corpo);
    expect((await resposta(caio, { acao: 'aceitar', valorCentavos: 200_00 })).json().erro).toBe('nao_e_sua_vez');
    const visto = (await pedir(duda, 'GET', url)).json().convite;
    expect(visto).toMatchObject({ sentido: 'recebido', minhaVez: true, taxa: null, outro: { nome: 'Caio R.' } });
    expect((await resposta(duda, { acao: 'propor', valorCentavos: 250_00 })).json()).toMatchObject({ valorCentavos: 250_00, minhaVez: false });
    expect((await resposta(duda, { acao: 'aceitar', valorCentavos: 250_00 })).json().erro).toBe('nao_e_sua_vez');
    expect((await resposta(caio, { acao: 'aceitar', valorCentavos: 200_00 })).json().erro).toBe('mudou');
    expect((await resposta(caio, { acao: 'aceitar', valorCentavos: 250_00 })).json()).toMatchObject({ situacao: 'aceito', outro: { nome: 'Duda Alves Melo', whatsapp: '11977776666' } });
    // Já tem compromisso nessa hora: some da busca por data, mas continua na busca geral.
    expect(await acha(eva, duda, { quando })).toBe(false);
    expect(await acha(eva, duda)).toBe(true);
    expect((await resposta(duda, { acao: 'cancelar', motivo: 'Fiquei doente' })).json()).toMatchObject({ situacao: 'cancelado', motivo: 'Fiquei doente', podeConversar: false });
    expect((await resposta(caio, { acao: 'cancelar' })).json().erro).toBe('fechado');
    // Ninguém troca as pessoas nem a data direto no banco.
    await expect(comContexto(banco, { usuarioId: duda.id }, (tx) => tx.execute(sql`update rede_convites set para_id = ${eva.id}`))).rejects.toThrow();
  });

  it('conversa: até 3 mensagens antes da resposta, e fecha com o convite', async () => {
    const [gil, hugo] = [await conta('Gil Dias'), await conta('Hugo Paz')];
    await pedir(hugo, 'PUT', '/rede/eu', perfil());
    const id = (await convidar(gil, hugo, { valorCentavos: null })).json().id;
    const falar = (q: Conta, texto: string) => pedir(q, 'POST', `/rede/convites/${id}/mensagens`, { texto });
    expect(await recebeu(hugo)).toHaveLength(1);
    push.enviados.length = 0;
    for (const t of ['Oi', 'Tudo bem?', 'Consegue?']) expect((await falar(gil, t)).statusCode).toBe(201);
    expect((await falar(gil, 'E aí?')).json().erro).toBe('espere');
    expect(await recebeu(hugo)).toHaveLength(1);
    expect((await falar(hugo, 'Consigo!')).statusCode).toBe(201);
    expect((await falar(gil, 'Boa')).json().mensagens.map((m: { texto: string; minha: boolean }) => [m.texto, m.minha]).slice(-2)).toEqual([['Consigo!', false], ['Boa', true]]);
    expect((await pedir(hugo, 'POST', `/rede/convites/${id}/resposta`, { acao: 'recusar' })).json().situacao).toBe('recusado');
    expect((await falar(gil, 'Por quê?')).json().erro).toBe('fechado');
  });

  it('pela igreja: só a liderança, entra na escala ao aceitar e cai se o encontro mudar', async () => {
    const [lia, max, nina] = [await conta('Lia Rocha'), await conta('Max Prado'), await conta('Nina Teles')];
    await pedir(max, 'PUT', '/rede/eu', perfil({ whatsapp: '11966665555' }));
    const igrejaId = (await pedir(lia, 'POST', '/igrejas', { nome: `Rede ${rodada}` })).json().id;
    const culto = async (dias: number) => (await pedir(lia, 'POST', `/igrejas/${igrejaId}/cultos`, { data: daqui(dias), local: 'Templo' })).json().id as string;
    const [um, dois] = [await culto(3), await culto(10)];
    const chamar = (q: Conta, cultoId: string) => pedir(q, 'POST', '/rede/convites', { paraId: max.id, instrumento: 'bateria', culto: { igrejaId, cultoId }, valorCentavos: 100_00 });
    expect((await chamar(nina, um)).statusCode).toBe(404);
    const c = (await chamar(lia, um)).json();
    expect(c).toMatchObject({ igreja: `Rede ${rodada}`, local: 'Templo', culto: { id: um, igrejaId } });
    const aceitar = (id: string) => pedir(max, 'POST', `/rede/convites/${id}/resposta`, { acao: 'aceitar', valorCentavos: 100_00 });
    const aceito = (await aceitar(c.id)).json();
    expect(aceito.culto).toBeNull();
    expect(aceito.repertorioUrl).toContain(`/v1/repertorio/${igrejaId}/${um}?t=`);
    expect((await app.inject({ url: aceito.repertorioUrl.replace(/^https?:\/\/[^/]+/, '') })).statusCode).toBe(200);
    const escala = async (id: string) => ((await pedir(lia, 'GET', `/igrejas/${igrejaId}/cultos`)).json().itens as { id: string; escala: { id: string; nome: string; confirmacao: string; funcao: string }[] }[]).find((x) => x.id === id)?.escala;
    const naEscala = (await escala(um))!;
    expect(naEscala).toHaveLength(1);
    expect(naEscala[0]).toMatchObject({ nome: 'Max Prado', confirmacao: 'confirmado', funcao: 'Bateria' });
    expect((await pedir(max, 'GET', `/igrejas/${igrejaId}/cultos`)).statusCode).toBe(404);

    // Mudou a data: o convite acompanha e a pessoa é avisada.
    push.enviados.length = 0;
    const nova = daqui(4);
    await pedir(lia, 'PATCH', `/igrejas/${igrejaId}/cultos/${um}`, { data: nova });
    expect((await pedir(max, 'GET', `/rede/convites/${c.id}`)).json().convite).toMatchObject({ quando: nova, situacao: 'aceito' });
    expect(await recebeu(max)).toHaveLength(1);
    // Tirar da escala cancela o convite.
    expect((await pedir(lia, 'DELETE', `/igrejas/${igrejaId}/escalas/${naEscala[0]!.id}`)).statusCode).toBe(204);
    expect((await pedir(max, 'GET', `/rede/convites/${c.id}`)).json().convite.situacao).toBe('cancelado');
    // Cancelar o encontro também.
    const c2 = (await chamar(lia, dois)).json();
    await aceitar(c2.id);
    expect(await escala(dois)).toHaveLength(1);
    expect((await pedir(lia, 'DELETE', `/igrejas/${igrejaId}/cultos/${dois}`)).statusCode).toBe(204);
    expect((await pedir(max, 'GET', `/rede/convites/${c2.id}`)).json().convite.situacao).toBe('cancelado');
    // Desistir tira da escala; excluir a conta não deixa nome nem contato para trás.
    const tres = await culto(12);
    const c3 = (await chamar(lia, tres)).json();
    await aceitar(c3.id);
    await pedir(max, 'POST', `/rede/convites/${c3.id}/resposta`, { acao: 'cancelar' });
    expect(await escala(tres)).toHaveLength(0);
    const quatro = await culto(14);
    await aceitar((await chamar(lia, quatro)).json().id);
    expect(await escala(quatro)).toHaveLength(1);
    expect((await pedir(max, 'DELETE', '/eu', { email: `rede-max-${rodada}@exemplo.com` })).statusCode).toBe(204);
    expect(await escala(quatro)).toHaveLength(0);
  });

  it('bloqueio some dos dois lados e cancela convites; a pessoa não descobre', async () => {
    const [olga, pedro] = [await conta('Olga Sá'), await conta('Pedro Luz')];
    for (const c of [olga, pedro]) await pedir(c, 'PUT', '/rede/eu', perfil());
    const id = (await convidar(olga, pedro)).json().id;
    expect((await pedir(pedro, 'PUT', '/rede/bloqueios', { usuarioId: olga.id, bloqueado: true })).statusCode).toBe(204);
    expect([await acha(olga, pedro), await acha(pedro, olga)]).toEqual([false, false]);
    expect((await pedir(olga, 'GET', `/rede/convites/${id}`)).json().convite).toMatchObject({ situacao: 'cancelado', podeConversar: false, motivo: null });
    expect((await convidar(olga, pedro)).json().erro).toBe('indisponivel');
    expect((await pedir(olga, 'GET', '/rede/bloqueios')).json().itens).toEqual([]);
    expect((await pedir(pedro, 'GET', '/rede/bloqueios')).json().itens).toEqual([{ usuarioId: olga.id, nome: 'Olga' }]);
    await pedir(pedro, 'PUT', '/rede/bloqueios', { usuarioId: olga.id, bloqueado: false });
    expect(await acha(olga, pedro)).toBe(true);
    expect((await pedir(pedro, 'PUT', '/rede/bloqueios', { usuarioId: randomUUID(), bloqueado: true })).statusCode).toBe(404);
  });

  it('avaliações: só depois de tocar, uma por pessoa, e só aparecem quando os dois avaliaram ou o prazo acabou', async () => {
    const [ugo, vera, xico] = [await conta('Ugo Farias'), await conta('Vera Costa Lins'), await conta('Xico Sales')];
    await pedir(vera, 'PUT', '/rede/eu', perfil());
    const combinar = async (de: Conta) => {
      const { id } = (await convidar(de, vera)).json();
      expect((await pedir(vera, 'POST', `/rede/convites/${id}/resposta`, { acao: 'aceitar', valorCentavos: 200_00 })).statusCode).toBe(200);
      return id as string;
    };
    const passar = (id: string, dias: number) => dono.query(`update rede_convites set quando = now() - $2 * interval '1 day' where id = $1`, [id, dias]);
    const avaliar = (q: Conta, id: string, nota: number, texto = '') => pedir(q, 'POST', `/rede/convites/${id}/avaliacao`, { nota, texto });
    const ver = async (q: Conta, id: string) => (await pedir(q, 'GET', `/rede/convites/${id}`)).json().convite;
    const id = await combinar(ugo);
    expect((await ver(ugo, id)).avaliacao).toBeNull();
    expect((await avaliar(ugo, id, 5)).json().erro).toBe('cedo');
    await passar(id, 1);
    expect((await ver(ugo, id)).avaliacao).toMatchObject({ pode: true, minha: null, dela: null });
    expect((await avaliar(xico, id, 1)).statusCode).toBe(404);
    expect((await avaliar(ugo, id, 6)).statusCode).toBe(400);
    push.enviados.length = 0;
    expect((await avaliar(ugo, id, 4, 'Pontual e preparada')).json().avaliacao).toMatchObject({ pode: false, minha: { nota: 4 }, dela: null });
    expect((await avaliar(ugo, id, 1)).json().erro).toBe('ja_avaliou');
    // Vera sabe que falta a dela, sem ver a nota em lugar nenhum.
    expect((await recebeu(vera)).map((c) => c.titulo)).toEqual(['Avaliaram como foi. Falta a sua']);
    expect((await ver(vera, id)).avaliacao).toMatchObject({ pode: true, dela: null });
    expect((await pedir(vera, 'GET', `/rede/pessoas/${vera.id}/avaliacoes`)).json()).toEqual({ comoMusico: null, itens: [] });
    const responder = (q: Conta, texto: string) => pedir(q, 'POST', `/rede/convites/${id}/avaliacao/resposta`, { texto });
    expect((await responder(vera, 'Oi?')).statusCode).toBe(404);
    expect((await avaliar(vera, id, 5, 'Som ótimo')).json().avaliacao).toMatchObject({ pode: false, dela: { nota: 4, texto: 'Pontual e preparada' } });
    expect((await responder(vera, 'Obrigada!')).json().avaliacao.dela.resposta).toBe('Obrigada!');
    expect((await responder(vera, 'De novo')).statusCode).toBe(404);
    expect((await ver(ugo, id)).avaliacao).toMatchObject({ minha: { resposta: 'Obrigada!' }, dela: { nota: 5, texto: 'Som ótimo' } });
    // A denúncia leva o que a pessoa escreveu na avaliação.
    await pedir(vera, 'POST', '/rede/denuncias', { usuarioId: ugo.id, conviteId: id, motivo: 'ofensa' });
    const { rows: [d] } = await dono.query('select conversa from rede_denuncias where sobre_id = $1', [ugo.id]);
    expect(d.conversa.at(-1)).toEqual({ doDenunciado: true, texto: 'Avaliação, nota 4: Pontual e preparada' });

    // Só um avaliou: aparece quando o prazo acaba, e aí ninguém avalia mais.
    const dois = await combinar(xico);
    await passar(dois, 2);
    await avaliar(xico, dois, 3, 'Atrasou');
    expect((await ver(vera, dois)).avaliacao.dela).toBeNull();
    await passar(dois, 15);
    expect((await ver(vera, dois)).avaliacao).toMatchObject({ pode: false, dela: { nota: 3 } });
    expect((await avaliar(vera, dois, 1)).json().erro).toBe('prazo');
    // Direto na tabela, ninguém lê.
    await expect(comContexto(banco, { usuarioId: vera.id }, (tx) => tx.execute(sql`select * from rede_avaliacoes`))).rejects.toThrow();

    // Com 2 pessoas ainda não há média; com a terceira, há. A mesma pessoa de novo só troca a nota dela.
    const media = async () => (await buscar(xico)).find((m) => m.usuarioId === vera.id)!.reputacao;
    expect(await media()).toBeNull();
    const yara = await conta('Yara Pio');
    for (const [q, nota] of [[yara, 5], [xico, 4]] as const) {
      const outro = await combinar(q);
      await passar(outro, 1);
      await avaliar(q, outro, nota);
      await passar(outro, 16);
    }
    expect(await media()).toEqual({ media: 4.3, pessoas: 3 });
    // Os textos são só para a própria pessoa e para quem lidera uma igreja.
    const ler = (q: Conta) => pedir(q, 'GET', `/rede/pessoas/${vera.id}/avaliacoes`);
    expect((await ler(xico)).statusCode).toBe(403);
    await pedir(yara, 'POST', '/igrejas', { nome: `Aval ${rodada}` });
    const lidas = (await ler(yara)).json();
    expect(lidas.comoMusico).toEqual({ media: 4.3, pessoas: 3 });
    expect(lidas.itens.map((i: { texto: string }) => i.texto)).toContain('Pontual e preparada');
    expect(JSON.stringify(lidas)).not.toMatch(new RegExp(`Ugo|Xico|${ugo.id}|${xico.id}`));
    // Quem foi suspenso deixa de contar.
    await dono.query('insert into rede_suspensos (usuario_id) values ($1)', [ugo.id]);
    expect(await media()).toBeNull();
    expect(JSON.stringify((await ler(yara)).json())).not.toContain('Pontual');
    // Bloqueou: a nota fica, o texto some.
    await pedir(vera, 'PUT', '/rede/bloqueios', { usuarioId: xico.id, bloqueado: true });
    expect((await ver(vera, dois)).avaliacao.dela).toEqual({ nota: 3, texto: '', resposta: null });
  });

  it('a nota de quem convida é da igreja quando o convite é por ela', async () => {
    const [zeca, ...musicos] = [await conta('Zeca Moura'), await conta('Ivo Um'), await conta('Joel Dois'), await conta('Kika Três'), await conta('Luan Quatro')];
    const igrejaId = (await pedir(zeca, 'POST', '/igrejas', { nome: `Nota ${rodada}` })).json().id;
    const chamar = async (m: Conta) => {
      await pedir(m, 'PUT', '/rede/eu', perfil());
      const cultoId = (await pedir(zeca, 'POST', `/igrejas/${igrejaId}/cultos`, { data: daqui(6), local: 'Templo' })).json().id;
      return (await pedir(zeca, 'POST', '/rede/convites', { paraId: m.id, instrumento: 'bateria', culto: { igrejaId, cultoId }, valorCentavos: null })).json().id as string;
    };
    for (const m of musicos.slice(0, 3)) {
      const id = await chamar(m);
      await pedir(m, 'POST', `/rede/convites/${id}/resposta`, { acao: 'aceitar', valorCentavos: null });
      await dono.query(`update rede_convites set quando = now() - interval '1 day' where id = $1`, [id]);
      expect((await pedir(m, 'POST', `/rede/convites/${id}/avaliacao`, { nota: 5 })).statusCode).toBe(201);
      await dono.query(`update rede_convites set quando = now() - interval '15 days' where id = $1`, [id]);
    }
    const id = await chamar(musicos[3]!);
    const nota = async (convite: string) => (await pedir(musicos[3]!, 'GET', `/rede/convites/${convite}`)).json().convite.outro.reputacao;
    expect(await nota(id)).toEqual({ media: 5, pessoas: 3 });
    // Num convite particular da mesma pessoa, a nota da igreja não vale.
    expect(await nota((await convidar(zeca, musicos[3]!)).json().id)).toBeNull();
  });

  it('vaga aberta: avisa quem serve, esconde o endereço, e quem é aceito fica com ela', async () => {
    const [abre, bia, cadu, dani, edu] = [await conta('Abel Prado'), await conta('Bia Nogueira'), await conta('Cadu Reis'), await conta('Dani Paes'), await conta('Edu Lobo')];
    await pedir(bia, 'PUT', '/rede/eu', perfil({ sobre: 'Louvor e samba', whatsapp: '11955554444' }));
    await pedir(cadu, 'PUT', '/rede/eu', perfil());
    await pedir(dani, 'PUT', '/rede/eu', perfil({ aceita: 'cache', cacheMinimoCentavos: 500_00 }));
    push.enviados.length = 0;
    const vaga = { instrumento: 'bateria', cidadeId, quando: daqui(6), local: 'Rua Secreta, 77', detalhes: 'Culto de jovens', valorCentavos: 150_00 };
    const criada = await pedir(abre, 'POST', '/rede/vagas', vaga);
    expect(criada.statusCode).toBe(201);
    const id = criada.json().vaga.id as string;
    expect(criada.json()).toMatchObject({ vaga: { minha: true, local: 'Rua Secreta, 77', situacao: 'aberta', ofertas: 0 } });
    expect((await recebeu(bia))[0]).toMatchObject({ url: `/rede/vaga/${id}` });
    // Cachê abaixo do mínimo e quem não tem perfil não são avisados.
    expect([await recebeu(dani), await recebeu(edu), await recebeu(abre)]).toEqual([[], [], []]);
    const buscarVagas = async (q: Conta, mais: object = {}) => ((await pedir(q, 'POST', '/rede/vagas/buscar', { onde: { cidadeId }, ...mais })).json().itens as { id: string }[]).find((v) => v.id === id);
    const vista = await buscarVagas(bia);
    expect(vista).toMatchObject({ minha: false, local: null, ofertas: 0, ateKm: 2, autor: { nome: 'Abel P.' }, conviteId: null });
    expect(JSON.stringify((await pedir(bia, 'GET', `/rede/vagas/${id}`)).json())).not.toContain('Secreta');
    expect(await buscarVagas(bia, { instrumento: 'voz' })).toBeUndefined();
    expect(await buscarVagas(bia, { aceita: 'voluntario' })).toBeUndefined();
    expect(await buscarVagas(abre)).toBeUndefined();

    const oferecer = (q: Conta, valorCentavos: number | null, texto = '') => pedir(q, 'POST', `/rede/vagas/${id}/ofertas`, { valorCentavos, texto });
    expect((await oferecer(edu, 150_00)).json().erro).toBe('sem_perfil');
    expect((await oferecer(abre, 150_00)).statusCode).toBe(404);
    push.enviados.length = 0;
    const daBia = (await oferecer(bia, 150_00, 'Moro pertinho')).json();
    expect(daBia).toMatchObject({ sentido: 'recebido', situacao: 'aberto', minhaVez: false, vagaId: id, local: 'Rua Secreta, 77', outro: { nome: 'Abel P.' } });
    expect((await recebeu(abre)).map((c) => c.titulo)).toEqual(['Um músico se ofereceu para a sua vaga']);
    expect((await oferecer(bia, 150_00)).json().erro).toBe('ja_se_ofereceu');
    // Quem se ofereceu não manda mensagem sem parar.
    const falar = (q: Conta, texto: string) => pedir(q, 'POST', `/rede/convites/${daBia.id}/mensagens`, { texto });
    expect([(await falar(bia, 'a')).statusCode, (await falar(bia, 'b')).statusCode, (await falar(bia, 'c')).json().erro]).toEqual([201, 201, 'espere']);
    const doCadu = (await oferecer(cadu, 200_00)).json();
    const daVaga = (await pedir(abre, 'GET', `/rede/vagas/${id}`)).json();
    expect(daVaga.vaga.ofertas).toBe(2);
    expect(daVaga.ofertas.every((c: { minhaVez: boolean }) => c.minhaVez)).toBe(true);
    const aberto = (await pedir(abre, 'GET', `/rede/convites/${daBia.id}`)).json();
    expect(aberto.perfil).toMatchObject({ sobre: 'Louvor e samba', instrumentos: ['bateria'] });
    expect(JSON.stringify(aberto)).not.toContain('5555');
    expect((await pedir(bia, 'GET', `/rede/vagas/${id}`)).json()).toMatchObject({ vaga: { ofertas: 0, conviteId: daBia.id }, ofertas: [] });

    // Quem abriu propõe outro valor ao Cadu; ele e a Bia são aceitos ao mesmo tempo: só um fica.
    const responder = (q: Conta, convite: string, corpo: object) => pedir(q, 'POST', `/rede/convites/${convite}/resposta`, corpo);
    await responder(abre, doCadu.id, { acao: 'propor', valorCentavos: 170_00 });
    push.enviados.length = 0;
    const dois = await Promise.all([
      responder(cadu, doCadu.id, { acao: 'aceitar', valorCentavos: 170_00 }), responder(abre, daBia.id, { acao: 'aceitar', valorCentavos: 150_00 }),
    ]);
    expect(dois.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const [ganhou, perdeu] = dois[0]!.statusCode === 200 ? [cadu, bia] : [bia, cadu];
    const conv = (q: Conta) => (q === bia ? daBia.id : doCadu.id);
    expect((await pedir(ganhou, 'GET', `/rede/convites/${conv(ganhou)}`)).json().convite.situacao).toBe('aceito');
    expect((await pedir(perdeu, 'GET', `/rede/convites/${conv(perdeu)}`)).json().convite).toMatchObject({ situacao: 'recusado', motivo: 'A vaga foi preenchida.' });
    expect((await recebeu(perdeu)).map((c) => c.titulo)).toContain('A vaga foi preenchida');
    expect(await buscarVagas(dani)).toBeUndefined();
    expect((await pedir(dani, 'GET', `/rede/vagas/${id}`)).statusCode).toBe(404);
    // A pessoa desistiu: dá para abrir de novo, e só quem abriu mexe.
    await responder(ganhou, conv(ganhou), { acao: 'cancelar' });
    expect((await pedir(bia, 'PUT', `/rede/vagas/${id}`, { aberta: true })).statusCode).toBe(404);
    expect((await pedir(abre, 'PUT', `/rede/vagas/${id}`, { aberta: true })).json().vaga.situacao).toBe('aberta');
    const daDani = (await oferecer(dani, 500_00)).json();
    expect((await pedir(abre, 'PUT', `/rede/vagas/${id}`, { aberta: false })).json().vaga.situacao).toBe('fechada');
    expect((await pedir(dani, 'GET', `/rede/convites/${daDani.id}`)).json().convite).toMatchObject({ situacao: 'recusado', motivo: 'A vaga foi fechada.' });
    // Ninguém fecha a vaga dos outros pondo a vaga no próprio convite.
    const { rows } = await comContexto(banco, { usuarioId: bia.id }, (tx) => tx.execute(sql`select * from mgb_rede_vaga_fechar(${id}::uuid, null)`));
    expect(rows).toEqual([]);
  });

  it('vaga: bloqueio esconde, denúncia leva o texto, e há limite de vagas abertas', async () => {
    const [fabi, guto] = [await conta('Fabi Leal'), await conta('Guto Sena')];
    await pedir(guto, 'PUT', '/rede/eu', perfil());
    const abrir = (dias: number) => pedir(fabi, 'POST', '/rede/vagas', { instrumento: 'bateria', cidadeId, quando: daqui(dias), local: 'Salão', detalhes: 'Manda foto antes', valorCentavos: null });
    const id = (await abrir(5)).json().vaga.id;
    expect((await pedir(guto, 'POST', '/rede/denuncias', { usuarioId: fabi.id, vagaId: id, motivo: 'assedio' })).statusCode).toBe(204);
    const { rows: [d] } = await dono.query('select conversa from rede_denuncias where sobre_id = $1', [fabi.id]);
    expect(d.conversa).toEqual([{ doDenunciado: true, texto: 'Vaga aberta: Manda foto antes' }]);
    for (const n of [6, 7, 8, 9]) expect((await abrir(n)).statusCode).toBe(201);
    expect((await abrir(10)).json().erro).toBe('muitas_vagas');
    expect((await pedir(guto, 'PUT', '/rede/bloqueios', { usuarioId: fabi.id, bloqueado: true })).statusCode).toBe(204);
    expect((await pedir(guto, 'GET', `/rede/vagas/${id}`)).statusCode).toBe(404);
    expect((await pedir(guto, 'POST', `/rede/vagas/${id}/ofertas`, { valorCentavos: null })).statusCode).toBe(404);
    const { rows } = await comContexto(banco, { usuarioId: guto.id }, (tx) => tx.execute(sql`select * from rede_vagas`));
    expect(rows).toEqual([]);
  });

  it('vaga de um encontro: só a liderança abre, o aceite entra na escala e cancelar o encontro fecha', async () => {
    const [helo, igor] = [await conta('Helena Dantas'), await conta('Igor Matos')];
    await pedir(igor, 'PUT', '/rede/eu', perfil());
    const igrejaId = (await pedir(helo, 'POST', '/igrejas', { nome: `Vaga ${rodada}` })).json().id;
    const culto = async (dias: number) => (await pedir(helo, 'POST', `/igrejas/${igrejaId}/cultos`, { data: daqui(dias), local: 'Templo' })).json().id as string;
    const [um, dois] = [await culto(3), await culto(9)];
    const abrir = (q: Conta, cultoId: string) => pedir(q, 'POST', '/rede/vagas', { instrumento: 'bateria', cidadeId, culto: { igrejaId, cultoId }, valorCentavos: null });
    expect((await abrir(igor, um)).statusCode).toBe(404);
    const { vaga } = (await abrir(helo, um)).json();
    expect(vaga).toMatchObject({ igreja: `Vaga ${rodada}`, local: 'Templo' });
    const c = (await pedir(igor, 'POST', `/rede/vagas/${vaga.id}/ofertas`, { valorCentavos: null })).json();
    expect((await pedir(helo, 'POST', `/rede/convites/${c.id}/resposta`, { acao: 'aceitar', valorCentavos: null })).statusCode).toBe(200);
    const escala = ((await pedir(helo, 'GET', `/igrejas/${igrejaId}/cultos`)).json().itens as { id: string; escala: { nome: string }[] }[]).find((x) => x.id === um)!.escala;
    expect(escala.map((e) => e.nome)).toEqual(['Igor Matos']);
    const v2 = (await abrir(helo, dois)).json().vaga;
    const nova = daqui(10);
    await pedir(helo, 'PATCH', `/igrejas/${igrejaId}/cultos/${dois}`, { data: nova });
    expect((await pedir(igor, 'GET', `/rede/vagas/${v2.id}`)).json().vaga.quando).toBe(nova);
    await pedir(helo, 'DELETE', `/igrejas/${igrejaId}/cultos/${dois}`);
    expect((await pedir(helo, 'GET', `/rede/vagas/${v2.id}`)).json().vaga.situacao).toBe('fechada');
  });

  it('denúncia vai para o revisor com a conversa; suspender tira da rede e dá para voltar atrás', async () => {
    const [rita, saulo, tina] = [await conta('Rita Gomes'), await conta('Saulo Braga'), await conta('Tina Revisora')];
    await pedir(saulo, 'PUT', '/rede/eu', perfil());
    await dono.query('insert into revisores (usuario_id) values ($1)', [tina.id]);
    const id = (await convidar(rita, saulo)).json().id;
    await pedir(saulo, 'POST', `/rede/convites/${id}/mensagens`, { texto: 'Me paga adiantado' });
    push.enviados.length = 0;
    expect((await pedir(rita, 'POST', '/rede/denuncias', { usuarioId: saulo.id, conviteId: id, motivo: 'golpe', texto: 'Pediu dinheiro' })).statusCode).toBe(204);
    expect((await pedir(tina, 'POST', '/rede/denuncias', { usuarioId: saulo.id, conviteId: id, motivo: 'golpe' })).statusCode).toBe(404);
    expect((await recebeu(tina)).map((c) => c.url)).toEqual(['/revisao']);
    expect((await pedir(rita, 'GET', '/rede/denuncias')).statusCode).toBe(403);
    const daFila = async () => ((await pedir(tina, 'GET', '/rede/denuncias')).json().itens as { id: string; sobre: { usuarioId: string } }[]).filter((d) => d.sobre.usuarioId === saulo.id);
    const [d] = await daFila();
    expect(d).toMatchObject({ motivo: 'golpe', texto: 'Pediu dinheiro', suspenso: false, denunciantes: 1, conversa: [{ doDenunciado: true, texto: 'Me paga adiantado' }] });
    expect(JSON.stringify(d)).not.toContain(rita.id);
    const decidir = (q: Conta, suspender: boolean) => pedir(q, 'POST', `/rede/denuncias/${d!.id}/decisao`, { suspender });
    expect((await decidir(rita, true)).statusCode).toBe(404);
    expect((await decidir(tina, true)).statusCode).toBe(204);
    expect((await pedir(saulo, 'GET', '/rede/eu')).json().acesso).toBe('suspenso');
    expect(await acha(rita, saulo)).toBe(false);
    expect((await pedir(rita, 'GET', `/rede/convites/${id}`)).json().convite.situacao).toBe('cancelado');
    expect(await daFila()).toMatchObject([{ suspenso: true }]);
    expect((await decidir(tina, false)).statusCode).toBe(204);
    expect((await pedir(saulo, 'GET', '/rede/eu')).json().acesso).toBe('liberado');
    expect(await daFila()).toEqual([]);
  });
});
