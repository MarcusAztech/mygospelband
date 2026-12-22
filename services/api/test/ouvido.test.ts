import { randomUUID } from 'node:crypto';
import { RodadaOuvido, TreinoDoDia } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { fonteDaMusica, montarRodada, nivelDoOuvido } from '../src/conteudo/ouvido.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const SEMENTES = Array.from({ length: 60 }, (_, i) => i);
const classes = (notas: number[]) => [...new Set(notas.map((n) => n % 12))].sort((a, b) => a - b).join();
const cifra = [{ parte: 'Refrão', acordes: ['Em7', 'C', 'G', 'D/F#', 'Em7', 'Bm'] }];
const comCifra = fonteDaMusica('Rio', 'G', cifra)!;

describe('rodada de ouvido', () => {
  it.each([['sem música', []], ['com a cifra', [comCifra]], ['só com o tom', [fonteDaMusica('Menor', 'Em', null)!]]])(
    '%s: toda pergunta tem uma só resposta certa', (_, fontes) => {
      for (const semente of SEMENTES) {
        const rodada = RodadaOuvido.parse(montarRodada(fontes, semente));
        expect(rodada.perguntas.map((p) => p.tipo)).toEqual(['modo', 'modo', 'modo', 'acorde', 'acorde', 'acorde', 'sequencia', 'sequencia']);
        for (const p of rodada.perguntas) {
          expect(p.opcoes[p.certa]).toBeDefined();
          const sons = p.opcoes.map((o) => o.acordes.map(classes).join('|'));
          expect(new Set(sons).size).toBe(sons.length);
          expect(new Set(p.opcoes.map((o) => o.rotulo)).size).toBe(p.opcoes.length);
        }
      }
    });

  it('a mesma semente dá a mesma rodada, e outra muda', () => {
    expect(montarRodada([comCifra], 7)).toEqual(montarRodada([comCifra], 7));
    expect(montarRodada([comCifra], 7)).not.toEqual(montarRodada([comCifra], 8));
  });

  it('a sequência certa é um trecho da música, e as outras não são', () => {
    const daMusica = ['Em → C → G → D', 'C → G → D → Em', 'G → D → Em → Bm'];
    for (const semente of SEMENTES) {
      for (const p of montarRodada([comCifra], semente).perguntas.filter((x) => x.tipo === 'sequencia')) {
        p.opcoes.forEach((o, i) => expect(daMusica.includes(o.rotulo)).toBe(i === p.certa));
      }
    }
  });

  it('maior e menor aparecem os dois, para ninguém acertar no chute', () => {
    for (const semente of SEMENTES) {
      const certas = montarRodada([comCifra], semente).perguntas.filter((p) => p.tipo === 'modo').map((p) => p.opcoes[p.certa]!.rotulo);
      expect(new Set(certas)).toEqual(new Set(['Maior', 'Menor']));
    }
  });

  it('explica o grau do acorde e diz de onde ele veio', () => {
    const perguntas = SEMENTES.flatMap((s) => montarRodada([comCifra], s).perguntas).filter((p) => p.tipo === 'acorde');
    const doDo = perguntas.find((p) => p.opcoes[p.certa]!.rotulo === 'C')!;
    expect(doDo.explicacao).toBe('Era C, o 4º grau de G.');
    expect(doDo.contexto).toBe('No tom de G, com os acordes de "Rio".');
    expect(classes(doDo.tonica!)).toBe('2,7,11');
    expect(montarRodada([fonteDaMusica('Menor', 'Em', null)!], 1).perguntas[0]!.contexto).toBe('No tom de Em, o mesmo de "Menor".');
  });

  it('não repete pergunta quando há acordes de sobra', () => {
    for (const semente of SEMENTES) {
      const certas = montarRodada([comCifra], semente).perguntas.filter((p) => p.tipo === 'acorde').map((p) => p.explicacao);
      expect(new Set(certas).size).toBe(3);
    }
  });

  it('acorde que a música não tem não é dito como dela', () => {
    const doisAcordes = fonteDaMusica('Curta', 'G', [{ parte: null, acordes: ['G', 'C', 'G', 'C'] }])!;
    const perguntas = SEMENTES.flatMap((s) => montarRodada([doisAcordes], s).perguntas).filter((p) => p.tipo !== 'sequencia');
    for (const p of perguntas) {
      expect(p.contexto).toBe(/^Era [GC],/.test(p.explicacao) ? 'No tom de G, com os acordes de "Curta".' : 'No tom de G, o mesmo de "Curta".');
    }
    expect(new Set(perguntas.map((p) => p.contexto)).size).toBe(2);
  });

  it('fácil: só maior ou menor e um de dois acordes', () => {
    for (const semente of SEMENTES) {
      const { nivel, perguntas } = RodadaOuvido.parse(montarRodada([comCifra], semente, 1));
      expect(nivel).toBe(1);
      expect(perguntas.map((p) => p.tipo)).toEqual([...Array(4).fill('modo'), ...Array(4).fill('acorde')]);
      expect(perguntas.every((p) => p.opcoes.length === 2)).toBe(true);
      const certas = perguntas.slice(0, 4).map((p) => p.opcoes[p.certa]!.rotulo).sort();
      expect(certas).toEqual(['Maior', 'Maior', 'Menor', 'Menor']);
    }
  });

  it('difícil: mais caminhos, quatro opções e maior ou menor sem a nota de baixo', () => {
    for (const fontes of [[comCifra], []]) {
      for (const semente of SEMENTES) {
        const { nivel, perguntas } = RodadaOuvido.parse(montarRodada(fontes, semente, 3));
        expect(nivel).toBe(3);
        expect(perguntas.map((p) => p.tipo)).toEqual(['modo', 'modo', 'acorde', 'acorde', ...Array(4).fill('sequencia')]);
        expect(perguntas.slice(0, 2).every((p) => p.opcoes.every((o) => o.acordes[0]!.length === 3))).toBe(true);
        for (const p of perguntas.slice(2)) {
          expect(p.opcoes).toHaveLength(4);
          const sons = p.opcoes.map((o) => o.acordes.map(classes).join('|'));
          expect(new Set(sons).size).toBe(4);
        }
      }
    }
  });

  it.each([
    ['começa no fácil', [], 1],
    ['uma nota boa ainda não sobe', [[1, 90]], 1],
    ['duas boas seguidas sobem', [[1, 90], [1, 80]], 2],
    ['a boa de outro nível não vale', [[2, 90], [1, 90]], 2],
    ['uma no meio segura', [[2, 90], [2, 60], [2, 90]], 2],
    ['duas ruins seguidas descem', [[3, 40], [3, 25]], 2],
    ['não passa do difícil nem cai do fácil', [[3, 100], [3, 100]], 3],
    ['não cai do fácil', [[1, 0], [1, 0]], 1],
  ])('%s', (_, ultimas, esperado) => {
    expect(nivelDoOuvido(ultimas.map(([nivel, nota]) => ({ nivel: nivel as 1 | 2 | 3, nota: nota! })))).toBe(esperado);
  });

  it('música sem tom que o app entenda não vira fonte', () => {
    expect(fonteDaMusica('Sem tom', null, null)).toBeNull();
    expect(fonteDaMusica('Estranho', 'H', null)).toBeNull();
  });
});

describe.skipIf(!temBanco)('ouvido pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });

  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('usa as músicas dos cultos da igreja, e quem é de fora não as vê', async () => {
    expect((await app.inject({ url: '/v1/ouvido/rodada' })).statusCode).toBe(401);
    const lider = await logar(app, enviador, `ouvido-lider-${rodada}@exemplo.com`);
    const vazia = RodadaOuvido.parse((await pedir(lider, 'GET', '/ouvido/rodada?semente=1')).json());
    expect(vazia.musicas).toEqual([]);
    expect(vazia.perguntas).toHaveLength(8);

    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Ouvido ${rodada}` })).json().id;
    const criar = async (titulo: string, tom?: string) => {
      const id = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json().id;
      const versaoId = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${id}/versoes`, { nome: 'Do culto', ...(tom ? { tom } : {}) })).json().versoes[0].id;
      return { musicaId: id, versaoId };
    };
    const itens = [await criar('Com tom', 'A'), await criar('Sem tom')];
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 3 * 86_400_000).toISOString() })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens })).statusCode).toBe(200);
    const cheia = RodadaOuvido.parse((await pedir(lider, 'GET', '/ouvido/rodada')).json());
    expect(cheia.musicas).toEqual(['Com tom']);
    expect(cheia.perguntas.every((p) => p.contexto === 'No tom de A, o mesmo de "Com tom".')).toBe(true);

    const outro = await logar(app, enviador, `ouvido-outro-${rodada}@exemplo.com`);
    expect((await pedir(outro, 'GET', '/ouvido/rodada')).json().musicas).toEqual([]);
    expect((await pedir(lider, 'GET', '/ouvido/rodada?semente=x')).statusCode).toBe(400);
  });

  it('a rodada conta minutos e o dia, sem mudar o instrumento de hoje nem virar aula', async () => {
    const ana = await logar(app, enviador, `ouvido-ana-${rodada}@exemplo.com`);
    await pedir(ana, 'POST', '/nivelamentos', { instrumento: 'baixo', experiencia: 'nunca', leCifra: false, tocaNoCulto: false });
    const antes = TreinoDoDia.parse((await pedir(ana, 'GET', '/treino-do-dia')).json());
    expect((await pedir(ana, 'POST', '/ouvido/resultados', { nota: 101 })).statusCode).toBe(400);
    const r = await pedir(ana, 'POST', '/ouvido/resultados', { nota: 100 });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toEqual({ nota: 100, minutos: 5 });
    const depois = TreinoDoDia.parse((await pedir(ana, 'GET', '/treino-do-dia')).json());
    expect(depois.minutosFeitos).toBe(5);
    expect(depois.sequencia.atual).toBe(1);
    expect(depois.itens[0]).toEqual(antes.itens[0]);
    const ganhas = (await pedir(ana, 'GET', '/conquistas')).json().itens.filter((c: { ganha: boolean }) => c.ganha);
    expect(ganhas).toEqual([]);
  });

  it('graus e vozes também contam no dia, sem mudar o instrumento nem dar conquista de nota', async () => {
    const bia = await logar(app, enviador, `ouvido-bia-${rodada}@exemplo.com`);
    await pedir(bia, 'POST', '/nivelamentos', { instrumento: 'baixo', experiencia: 'nunca', leCifra: false, tocaNoCulto: false });
    const antes = TreinoDoDia.parse((await pedir(bia, 'GET', '/treino-do-dia')).json());
    expect((await app.inject({ method: 'POST', url: '/v1/praticas-livres', payload: { tipo: 'graus', nota: 80 } })).statusCode).toBe(401);
    for (const ruim of [{ tipo: 'teclado-1-1', nota: 80 }, { tipo: 'graus', nota: 101 }, { tipo: 'graus' }]) {
      expect((await pedir(bia, 'POST', '/praticas-livres', ruim)).statusCode).toBe(400);
    }
    for (const [tipo, minutos] of [['graus', 1], ['vozes', 1], ['ouvido', 5]] as const) {
      const r = await pedir(bia, 'POST', '/praticas-livres', { tipo, nota: 100 });
      expect([r.statusCode, r.json()]).toEqual([201, { nota: 100, minutos }]);
    }
    const depois = TreinoDoDia.parse((await pedir(bia, 'GET', '/treino-do-dia')).json());
    expect([depois.minutosFeitos, depois.sequencia.atual]).toEqual([7, 1]);
    expect(depois.itens[0]).toEqual(antes.itens[0]);
    expect((await pedir(bia, 'GET', '/conquistas')).json().itens.filter((c: { ganha: boolean }) => c.ganha)).toEqual([]);
  });

  it('o nível sobe com as notas, e a pessoa pode escolher outro', async () => {
    const caio = await logar(app, enviador, `ouvido-caio-${rodada}@exemplo.com`);
    const nivel = async (q = '') => (await pedir(caio, 'GET', `/ouvido/rodada${q}`)).json().nivel;
    expect(await nivel()).toBe(1);
    expect(await nivel('?nivel=3')).toBe(3);
    expect((await pedir(caio, 'GET', '/ouvido/rodada?nivel=4')).statusCode).toBe(400);
    for (let i = 0; i < 2; i++) expect((await pedir(caio, 'POST', '/praticas-livres', { tipo: 'ouvido', nota: 100, nivel: 1 })).statusCode).toBe(201);
    // Graus e vozes não mexem no nível do ouvido.
    await pedir(caio, 'POST', '/praticas-livres', { tipo: 'graus', nota: 10 });
    expect(await nivel()).toBe(2);
    await pedir(caio, 'POST', '/praticas-livres', { tipo: 'ouvido', nota: 60, nivel: 3 });
    expect(await nivel()).toBe(3);
    expect((await pedir(caio, 'GET', '/conquistas')).json().itens.filter((c: { ganha: boolean }) => c.ganha)).toEqual([]);
    // O app antigo não manda o nível: valia o normal.
    await pedir(caio, 'POST', '/ouvido/resultados', { nota: 60 });
    expect(await nivel()).toBe(2);
  });
});
