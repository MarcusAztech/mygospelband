import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CenaLuz, Culto } from '@mgb/contratos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gravarBaixado, gravarConfig, lerBaixado, lerConfig } from '../src/guarda.js';
import { Motor, type Aparelho, type Quadro } from '../src/motor.js';
import { cultoDaVez } from '../src/nuvem.js';
import { criarServidor, type Comando } from '../src/servidor.js';
import { brilho, estadoDoQuadro, Fita } from '../src/wled.js';
import { fitaSimulada } from './fita-simulada.js';

const cena = (x: Partial<CenaLuz> = {}): CenaLuz => ({ cores: ['azul'], intensidade: 80, movimento: 'parado', transicaoSegundos: 1, ...x });
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const musica = (n: number, partes: object[], bpm: number | null = 120) =>
  ({ musicaId: id(n), titulo: `Música ${n}`, tom: 'G', versao: { bpm, compasso: '4/4', mapa: partes } });
const culto = (n: number, repertorio: object[], data = '2026-12-27T21:00:00.000Z') =>
  ({ id: id(n), data, local: null, ministerioId: null, escala: [], repertorio }) as unknown as Culto;
const parte = (nome: string, c?: CenaLuz) => ({ parte: nome, vezes: 1, ...(c && { cena: c }) });
const quadro = (x: Partial<Quadro> = {}): Quadro => ({ cores: Array(8).fill('#2F6BFF'), aneis: Array(8).fill(0), intensidade: 80, ...x });
const espiao = (pontos: Aparelho['pontos'] = [null]) => ({ pontos, aplicar: vi.fn<Aparelho['aplicar']>(), brilhar: vi.fn<Aparelho['brilhar']>() });

afterEach(() => { vi.useRealTimers(); });

describe('cena para WLED', () => {
  it('cobre a fita toda com trechos seguidos, cada um com a sua cor', () => {
    const e = estadoDoQuadro(quadro({ cores: ['#0000FF', '#FFFFFF', '#0000FF', '#FFFFFF', '#0000FF', '#FFFFFF', '#0000FF', '#FFFFFF'] }), 61, 1500);
    const vivos = (e.seg as { start: number; stop: number; col: number[][] }[]).filter((s) => s.stop > 0);
    expect(vivos).toHaveLength(8);
    expect(vivos[0]!.start).toBe(0);
    expect(vivos.at(-1)!.stop).toBe(61);
    vivos.slice(1).forEach((s, i) => expect(s.start).toBe(vivos[i]!.stop));
    expect(vivos[0]!.col).toEqual(vivos[2]!.col);
    expect(vivos[0]!.col).not.toEqual(vivos[1]!.col);
    expect(e).toMatchObject({ on: true, bri: 204, tt: 15 });
  });
  it('fita com menos LEDs do que trechos não cria trecho vazio', () => {
    expect((estadoDoQuadro(quadro(), 3, 0).seg as { stop: number }[]).filter((s) => s.stop > 0)).toHaveLength(3);
  });
  it('apaga com on:false, sem brilho 0', () => { expect(brilho(0, 300)).toEqual({ on: false, tt: 3 }); });
});

describe('fita', () => {
  it('manda um pedido por vez e, atrasada, fica com o último', async () => {
    const wled = await fitaSimulada();
    wled.demora = 40;
    const fita = new Fita(wled.endereco);
    for (const i of [10, 20, 30, 40, 100]) fita.aplicar(quadro({ intensidade: i }), 0);
    await vi.waitFor(() => expect(wled.recebidos.at(-1)?.estado.bri).toBe(255));
    expect(wled.maximo).toBe(1);
    expect(wled.recebidos.length).toBeLessThan(4);
    await wled.fechar();
  });
  it('fita que voltou ou reiniciou recebe a cena inteira de novo', async () => {
    const wled = await fitaSimulada();
    const fita = new Fita(wled.endereco);
    wled.fora = true;
    fita.aplicar(quadro(), 0);
    await vi.waitFor(() => expect(wled.aoMesmoTempo).toBe(0));
    fita.vigiar();
    await new Promise((r) => setTimeout(r, 50));
    expect(fita.ligada).toBe(false);
    wled.fora = false;
    fita.vigiar();
    await vi.waitFor(() => expect(wled.recebidos).toHaveLength(1));
    fita.vigiar();
    await new Promise((r) => setTimeout(r, 50));
    expect(wled.recebidos).toHaveLength(1);
    wled.uptime = 2;
    fita.vigiar();
    await vi.waitFor(() => expect(wled.recebidos).toHaveLength(2));
    expect(wled.recebidos[1]!.estado.seg).toBeDefined();
    await wled.fechar();
  });
});

describe('motor', () => {
  it('anda pelas partes, passa para a próxima música e termina na luz geral', () => {
    const m = new Motor([espiao()]);
    m.usar(culto(1, [musica(1, [parte('Intro'), parte('Refrão')]), musica(2, [])]));
    const onde = () => { const e = m.estado(); return e.geral ? 'geral' : `${e.musica}-${e.parte}`; };
    const vistos = [onde()];
    for (let i = 0; i < 4; i += 1) { m.proxima(); vistos.push(onde()); }
    expect(vistos).toEqual(['geral', '0-0', '0-1', '1-0', 'geral']);
    m.anterior(); m.anterior();
    expect(onde()).toBe('0-1');
    expect(m.ir(0, 9)).toBe(false);
    expect(onde()).toBe('0-1');
    m.parar();
  });
  it('sem culto, os botões não quebram e a luz geral fica acesa', () => {
    const a = espiao();
    const m = new Motor([a]);
    m.comecar(); m.proxima(); m.anterior(); m.luzGeral();
    expect(m.estado().geral).toBe(true);
    expect(a.aplicar).toHaveBeenCalled();
  });
  it('repertório mudou no app: continua na música que está tocando', () => {
    const m = new Motor([espiao()]);
    m.usar(culto(1, [musica(1, [parte('Verso')]), musica(2, [parte('Verso'), parte('Refrão')])]));
    m.ir(1, 1);
    m.usar(culto(1, [musica(3, []), musica(1, [parte('Verso')]), musica(2, [parte('Verso'), parte('Refrão')])]));
    expect(m.estado()).toMatchObject({ musica: 2, parte: 1, geral: false });
    m.parar();
  });
  it('nunca pisca mais de 2 vezes por segundo, nem em música rápida', () => {
    vi.useFakeTimers();
    for (const bpm of [60, 119, 121, 180, 240, 300]) {
      const a = espiao();
      const m = new Motor([a]);
      m.usar(culto(1, [musica(1, [parte('Refrão', cena({ movimento: 'pulsar', transicaoSegundos: 0 }))], bpm)]));
      m.proxima();
      a.brilhar.mockClear();
      vi.advanceTimersByTime(10_000);
      const quedas = a.brilhar.mock.calls.filter(([p]) => p < 80).length;
      expect(quedas).toBeGreaterThan(5);
      expect(quedas).toBeLessThanOrEqual(21);
      m.parar();
    }
  });
});

describe('luz pela posição', () => {
  const linha = (...xs: number[]) => xs.map((x) => ({ x, y: 0.1 }));
  it('divide as cores pelo palco inteiro, e não por aparelho', () => {
    const [a, b] = [espiao(linha(0.9, 0.1)), espiao(linha(0.5))];
    const m = new Motor([a, b]);
    m.usar(culto(1, [musica(1, [parte('Verso', cena({ cores: ['azul', 'ambar'], desenho: 'centro' }))])]));
    m.proxima();
    expect(a.aplicar.mock.lastCall![0].cores).toEqual(['#2F6BFF', '#2F6BFF']);
    expect(b.aplicar.mock.lastCall![0].cores).toEqual(['#FFB020']);
    m.parar();
  });
  it('respira do centro para as pontas, e cada ponto continua lento', () => {
    vi.useFakeTimers();
    const a = espiao(linha(0, 0.5, 1));
    const m = new Motor([a]);
    m.usar(culto(1, [musica(1, [parte('Ponte', cena({ movimento: 'respirar', transicaoSegundos: 0 }))], 240)]));
    m.proxima();
    vi.advanceTimersByTime(10_000);
    const de = (anel: number) => a.brilhar.mock.calls.filter(([p, , n]) => n === anel && p < 80).length;
    expect(a.brilhar.mock.calls[0]![2]).toBe(0);
    expect(de(0)).toBeGreaterThan(2);
    expect(de(2)).toBeGreaterThan(2);
    // Vai e volta em 2 segundos: bem abaixo de 2 piscadas por segundo.
    expect(de(0)).toBeLessThanOrEqual(6);
    m.parar();
    const n = a.brilhar.mock.calls.length;
    vi.advanceTimersByTime(10_000);
    expect(a.brilhar.mock.calls.length).toBe(n);
  });
  it('acende um ponto só para marcar, e volta sozinho se a pessoa sumir', () => {
    vi.useFakeTimers();
    const [a, b] = [espiao(), espiao([null, null])];
    const m = new Motor([a, b]);
    m.identificar(b, 1);
    expect([a, b].map((x) => x.aplicar.mock.lastCall![0].cores)).toEqual([['#000000'], ['#000000', '#FFFFFF']]);
    vi.advanceTimersByTime(120_000);
    expect(a.aplicar.mock.lastCall![0].cores).toEqual(['#FFD9A0']);
    m.parar();
  });
});

describe('automático', () => {
  // 120 BPM em 4/4: um compasso dura 2 segundos.
  const comTempo = (nome: string, compassos?: number, vezes = 1) => ({ parte: nome, vezes, ...(compassos && { compassos }) });
  const preparar = (partes: object[]) => {
    vi.useFakeTimers();
    const m = new Motor([espiao()]);
    const c = culto(1, [musica(1, partes), musica(2, partes)]);
    m.usar(c);
    m.andarSozinha(true);
    return { m, c, onde: () => { const e = m.estado(); return e.geral ? 'geral' : `${e.musica}-${e.parte}`; } };
  };

  it('passa as partes no tempo, com as repetições, e para na última', () => {
    const { m, onde } = preparar([comTempo('Intro', 2), comTempo('Refrão', 4, 2), comTempo('Final', 1)]);
    vi.advanceTimersByTime(60_000);
    expect([onde(), m.estado().espera]).toEqual(['geral', 'toque']);
    m.proxima();
    expect(m.estado().faltaMs).toBe(4000);
    vi.advanceTimersByTime(3999);
    expect(onde()).toBe('0-0');
    vi.advanceTimersByTime(1);
    expect(onde()).toBe('0-1');
    vi.advanceTimersByTime(16_000);
    expect(onde()).toBe('0-2');
    vi.advanceTimersByTime(60_000);
    expect([onde(), m.estado().espera, m.estado().faltaMs]).toEqual(['0-2', 'ultima', null]);
    m.parar();
  });
  it('o toque logo depois da troca acerta o tempo sem pular parte; mais tarde, passa', () => {
    const { m, onde } = preparar([comTempo('Intro', 2), comTempo('Verso', 4), comTempo('Refrão', 4), comTempo('Final', 1)]);
    m.proxima();
    vi.advanceTimersByTime(4500);
    m.proxima();
    expect([onde(), m.estado().faltaMs]).toEqual(['0-1', 8000]);
    vi.advanceTimersByTime(3000);
    m.proxima();
    expect([onde(), m.estado().faltaMs]).toEqual(['0-2', 8000]);
    // Na última parte também: acertar o tempo não pode começar a próxima música.
    vi.advanceTimersByTime(8200);
    m.proxima();
    expect(onde()).toBe('0-3');
    m.proxima();
    expect(onde()).toBe('1-0');
    m.parar();
  });
  it('parte sem compassos espera o toque; luz geral e desligar param a contagem', () => {
    const { m, onde } = preparar([comTempo('Ministração'), comTempo('Refrão', 4), comTempo('Final', 1)]);
    m.proxima();
    vi.advanceTimersByTime(60_000);
    expect([onde(), m.estado().espera]).toEqual(['0-0', 'sem_tempo']);
    m.proxima();
    m.luzGeral();
    vi.advanceTimersByTime(60_000);
    expect(onde()).toBe('geral');
    m.ir(0, 1);
    m.andarSozinha(false);
    vi.advanceTimersByTime(60_000);
    expect([onde(), m.estado().espera]).toEqual(['0-1', null]);
    m.parar();
  });
  it('baixar o mesmo culto de novo não mexe na contagem; computador que travou não solta trocas atrasadas', () => {
    const { m, c, onde } = preparar([comTempo('Intro', 2), comTempo('Verso', 4), comTempo('Final', 1)]);
    m.proxima();
    vi.advanceTimersByTime(1000);
    m.usar(structuredClone(c));
    expect(m.estado().faltaMs).toBe(3000);
    vi.setSystemTime(Date.now() + 60_000);
    vi.advanceTimersByTime(60_000);
    expect([onde(), m.estado().espera]).toEqual(['0-0', 'toque']);
    m.parar();
  });
});

describe('página de quem opera', () => {
  const abrir = async () => {
    const comandos: Comando[] = [];
    const s = criarServidor({ senha: '123456', estado: () => ({ ok: 1 }), comandar: (c) => comandos.push(c) });
    await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
    const mandar = (senha: string, corpo: unknown) => fetch(`${url}/comando`, { method: 'POST', headers: { 'x-senha': senha }, body: JSON.stringify(corpo) });
    return { comandos, url, mandar, fechar: () => s.close() };
  };
  it('só obedece com a senha e com comando válido', async () => {
    const p = await abrir();
    expect((await fetch(p.url)).status).toBe(200);
    expect((await fetch(`${p.url}/estado`)).status).toBe(401);
    expect((await p.mandar('000000', { acao: 'proxima' })).status).toBe(401);
    expect((await p.mandar('123456', { acao: 'explodir' })).status).toBe(400);
    expect((await p.mandar('123456', { acao: 'proxima' })).status).toBe(200);
    expect(p.comandos).toEqual([{ acao: 'proxima' }]);
    p.fechar();
  });
  it('depois de dez erros, trava até para a senha certa', async () => {
    const p = await abrir();
    for (let i = 0; i < 10; i += 1) await p.mandar('000000', { acao: 'proxima' });
    expect((await p.mandar('123456', { acao: 'proxima' })).status).toBe(429);
    p.fechar();
  });
});

describe('culto da vez e arquivos', () => {
  it('escolhe o culto que está acontecendo ou, sem ele, o próximo', () => {
    const c = [culto(1, [], '2026-12-27T13:00:00Z'), culto(2, [], '2026-12-27T15:00:00Z'), culto(3, [], '2026-12-27T22:00:00Z')];
    const as = (h: string) => cultoDaVez(c, Date.parse(`2026-12-27T${h}:00Z`))?.id;
    expect([as('08:00'), as('13:30'), as('15:10'), as('21:30')]).toEqual([id(1), id(1), id(2), id(3)]);
    expect(cultoDaVez(c, Date.parse('2026-12-30T00:00:00Z'))).toBeNull();
  });
  it('guarda só para o dono e segue sem o culto se o arquivo estragar', async () => {
    const pasta = await mkdtemp(join(tmpdir(), 'mgb-luz-'));
    await gravarConfig({ ...(await lerConfig(pasta)), token: 'segredo' }, pasta);
    expect((await lerConfig(pasta)).token).toBe('segredo');
    if (process.platform !== 'win32') expect((await stat(join(pasta, 'config.json'))).mode & 0o077).toBe(0);
    await gravarBaixado({ em: 'x', cultos: [] }, pasta);
    expect(await lerBaixado(pasta)).toEqual({ em: 'x', cultos: [] });
    await writeFile(join(pasta, 'cultos.json'), (await readFile(join(pasta, 'cultos.json'), 'utf8')).slice(0, 5));
    expect(await lerBaixado(pasta)).toBeNull();
  });
});
