import { randomUUID } from 'node:crypto';
import { EscalaDoTom, type InstrumentoEscala, type TipoEscala } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { escalaDoTom } from '../src/conteudo/escalas.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const TONICAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const TONS = TONICAS.flatMap((t) => [t, `${t}m`]);
const TIPOS: TipoEscala[] = ['completa', 'pentatonica'];
const nomes = (tom: string, tipo: TipoEscala) => escalaDoTom(tom, tipo, 'violao')!.notas.map((n) => n.nome).join(' ');

describe('escala do tom', () => {
  it('escreve cada nota com o nome que ela tem no tom', () => {
    expect(nomes('G', 'completa')).toBe('Sol Lá Si Dó Ré Mi Fá#');
    expect(nomes('F', 'completa')).toBe('Fá Sol Lá Si♭ Dó Ré Mi');
    expect(nomes('Em', 'completa')).toBe('Mi Fá# Sol Lá Si Dó Ré');
    expect(nomes('G', 'pentatonica')).toBe('Sol Lá Si Ré Mi');
    expect(nomes('Am', 'pentatonica')).toBe('Lá Dó Ré Mi Sol');
    expect(escalaDoTom('Am', 'pentatonica', 'violao')!.notas.map((n) => n.grau)).toEqual([1, 3, 4, 5, 7]);
  });
  it('diz o relativo, que tem as mesmas notas', () => {
    expect(['G', 'Em', 'F', 'Bbm'].map((t) => escalaDoTom(t, 'completa', 'teclado')!.relativo)).toEqual(['Em', 'G', 'Dm', 'Db']);
    for (const tom of TONS) for (const tipo of TIPOS) {
      const dele = escalaDoTom(tom, tipo, 'teclado')!;
      const doOutro = escalaDoTom(dele.relativo, tipo, 'teclado')!;
      const classes = (e: typeof dele) => e.notas.map((n) => n.classe).sort((a, b) => a - b);
      expect(classes(doOutro), tom).toEqual(classes(dele));
    }
  });
  it('em Lá menor, a pentatônica da casa 5 é o desenho das aulas', () => {
    const lugar = escalaDoTom('Am', 'pentatonica', 'guitarra')!.lugares.find((l) => l.casas[0] === 4)!;
    expect(lugar.posicoes.map((p) => `${p.corda}:${p.casa}`)).toEqual(['6:5', '6:8', '5:5', '5:7', '4:5', '4:7', '3:5', '3:7', '2:5', '2:8', '1:5', '1:8']);
    expect(lugar.notas).toEqual([45, 48, 50, 52, 55, 57, 55, 52, 50, 48, 45]);
  });
  it('em todo tom e instrumento, só mostra notas da escala, sem repetir a mesma altura, e o caminho sobe e desce uma oitava', () => {
    for (const instrumento of ['violao', 'guitarra', 'baixo'] satisfies InstrumentoEscala[]) for (const tom of TONS) for (const tipo of TIPOS) {
      const onde = `${instrumento} ${tom} ${tipo}`;
      const e = EscalaDoTom.parse({ ...escalaDoTom(tom, tipo, instrumento), musicas: [] });
      const classes = e.notas.map((n) => n.classe);
      const altura = (p: { corda: number; casa: number }) => e.afinacao!.at(-p.corda)! + p.casa;
      expect(new Set(e.lugares.map((l) => l.casas[0])).size, onde).toBe(e.lugares.length);
      for (const l of e.lugares) {
        const alturas = l.posicoes.map(altura);
        // Sem buraco: da primeira à última, todas as notas da escala estão no desenho.
        const todas = Array.from({ length: alturas.at(-1)! - alturas[0]! + 1 }, (_, i) => alturas[0]! + i).filter((n) => classes.includes(n % 12));
        expect(alturas, onde).toEqual(todas);
        expect([l.casas.length, l.casas.at(-1)! <= 12], onde).toEqual([5, true]);
        expect(l.posicoes.every((p) => l.casas.includes(p.casa)), onde).toBe(true);
        expect(l.caminho.map(altura), onde).toEqual(l.notas);
        const meio = classes.length;
        expect([l.notas[0]! % 12, l.notas[meio]! - l.notas[0]!, l.notas.length], onde).toEqual([classes[0], 12, meio * 2 + 1]);
        expect(l.notas.slice(meio), onde).toEqual(l.notas.slice(0, meio + 1).reverse());
      }
    }
  });
  it('no teclado, uma oitava a partir do meio do teclado', () => {
    const e = escalaDoTom('D', 'completa', 'teclado')!;
    expect([e.afinacao, e.lugares]).toEqual([null, [{ casas: [], posicoes: [], caminho: [], notas: [62, 64, 66, 67, 69, 71, 73, 74, 73, 71, 69, 67, 66, 64, 62] }]]);
  });
  it('tom que não existe volta nulo', () => { expect(escalaDoTom('H', 'completa', 'violao')).toBeNull(); });
});

describe.skipIf(!temBanco)('escala pela API', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  beforeAll(async () => {
    await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('abre no instrumento da pessoa e no tom da música do culto, e a prática conta no dia', async () => {
    expect((await app.inject({ url: '/v1/escalas' })).statusCode).toBe(401);
    const ana = await logar(app, enviador, `escala-${randomUUID().slice(0, 8)}@exemplo.com`);
    const ver = async (q = '') => EscalaDoTom.parse((await pedir(ana, 'GET', `/escalas${q}`)).json());
    expect(await ver()).toMatchObject({ tom: 'G', tipo: 'completa', instrumento: 'violao', musicas: [] });
    expect(await ver('?tom=F%23m&tipo=pentatonica&instrumento=baixo')).toMatchObject({ tom: 'F#m', tipo: 'pentatonica', instrumento: 'baixo' });
    for (const q of ['?tom=H', '?tipo=blues', '?instrumento=bateria']) expect((await pedir(ana, 'GET', `/escalas${q}`)).statusCode).toBe(400);

    const { id } = (await pedir(ana, 'POST', '/igrejas', { nome: 'Igreja da Escala' })).json();
    // Quem canta e toca baixo vê o baixo: voz não tem braço nem teclado.
    expect((await pedir(ana, 'PUT', `/igrejas/${id}/eu/instrumentos`, { instrumentos: ['voz', 'baixo'] })).statusCode).toBe(200);
    const musica = (await pedir(ana, 'POST', `/igrejas/${id}/musicas`, { titulo: 'Canção da Ana', origemDeclarada: 'Composição' })).json();
    const culto = (await pedir(ana, 'POST', `/igrejas/${id}/cultos`, { data: new Date(Date.now() + 86_400_000).toISOString() })).json();
    const rep = await pedir(ana, 'PUT', `/igrejas/${id}/cultos/${culto.id}/repertorio`, { itens: [{ musicaId: musica.id, tom: 'Em' }] });
    expect(rep.statusCode, rep.body).toBe(200);
    // Não precisa de cifra: basta o tom.
    expect(await ver()).toMatchObject({ tom: 'Em', instrumento: 'baixo', musicas: [{ titulo: 'Canção da Ana', tom: 'Em' }] });

    const r = await pedir(ana, 'POST', '/praticas-livres', { tipo: 'escalas', nota: 90 });
    expect([r.statusCode, r.json()]).toEqual([201, { nota: 90, minutos: 2 }]);
    const rapidos = (await pedir(ana, 'GET', '/praticas-livres')).json().itens;
    expect(rapidos.find((i: { tipo: string }) => i.tipo === 'escalas')).toMatchObject({ nivel: null, vezes: 1, ultima: { nota: 90 } });
  });
});
