import { comecarAndamento, type Culto, type EstadoBanda, type ItemRepertorio, type Letra } from '@mgb/contratos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Banda } from '../src/banda.js';
import { acharMusica, Holyrics, partesDosSlides } from '../src/holyrics.js';
import { Motor, type Aparelho } from '../src/motor.js';
import { holyricsSimulado } from './holyrics-simulado.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// 120 BPM em 4/4: um compasso dura 2 segundos.
const mapa = [{ parte: 'Introdução', vezes: 1, compassos: 1 }, { parte: 'Verso', vezes: 1, compassos: 2 }, { parte: 'Refrão', vezes: 2, compassos: 1 }];
const musica = (n: number, partes: object[] = mapa) => ({ ordem: n, musicaId: id(n), titulo: `Música ${n}`, tom: 'G', versao: { id: id(100 + n), bpm: 120, compasso: '4/4', mapa: partes } }) as unknown as ItemRepertorio;
const culto = (...repertorio: ItemRepertorio[]) => ({ id: id(1), data: '2026-12-27T21:00:00.000Z', escala: [], repertorio }) as unknown as Culto;
const espiao = () => ({ pontos: [null], aplicar: vi.fn<Aparelho['aplicar']>(), brilhar: vi.fn<Aparelho['brilhar']>() });
const plano = (m: ItemRepertorio, agora = 0) => comecarAndamento(m, 0, agora)!;

afterEach(() => { vi.useRealTimers(); });

describe('luz seguindo a banda', () => {
  const preparar = (c = culto(musica(1), musica(2))) => {
    vi.useFakeTimers({ now: 1_000_000 });
    const luz = espiao();
    const m = new Motor([luz]);
    m.usar(c);
    luz.aplicar.mockClear();
    return { m, luz };
  };
  it('muda no começo da parte, uma vez só, e a repetição não refaz a luz', () => {
    const { m, luz } = preparar();
    const a = plano(musica(2));
    const em = (s: number) => { m.seguir(a, a.inicio + s * 1000); const e = m.estado(); return e.geral ? 'geral' : `${e.musica}.${e.parte}`; };
    expect([-1, 0, 1.9, 2, 5.9, 6, 8].map(em)).toEqual(['geral', '1.0', '1.0', '1.1', '1.1', '1.2', '1.2']);
    expect(luz.aplicar).toHaveBeenCalledTimes(3);
    em(11);
    expect(m.estado()).toMatchObject({ parte: 2, geral: false, banda: { tocando: null } });
    m.parar();
  });
  it('quem mexe na mão fica com a luz até a próxima música', () => {
    const { m } = preparar();
    const a = plano(musica(1));
    m.seguir(a, a.inicio);
    m.luzGeral();
    m.seguir(a, a.inicio + 2000);
    expect(m.estado()).toMatchObject({ geral: true, banda: { naMao: true } });
    m.seguirBanda(true);
    m.seguir(a, a.inicio + 2100);
    expect(m.estado()).toMatchObject({ geral: false, parte: 1 });
    m.luzGeral();
    const b = plano(musica(2));
    m.seguir(b, b.inicio);
    expect(m.estado()).toMatchObject({ geral: false, musica: 1, parte: 0 });
    m.parar();
  });
  it('com o mapa daqui diferente do da banda, acha a parte pelo nome', () => {
    const { m } = preparar(culto(musica(1, [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 1 }])));
    const a = plano(musica(1));
    m.seguir(a, a.inicio);
    expect(m.estado().geral).toBe(true);
    m.seguir(a, a.inicio + 6000);
    expect(m.estado().parte).toBe(1);
    m.parar();
  });
  it('o pulso da luz cai no tempo da música', () => {
    const cena = { cores: ['azul'], intensidade: 80, movimento: 'pulsar', transicaoSegundos: 0 };
    const { m, luz } = preparar(culto(musica(1, [{ parte: 'Refrão', vezes: 1, compassos: 8, cena }])));
    const a = plano(musica(1, [{ parte: 'Refrão', vezes: 1, compassos: 8 }]));
    const quedas: number[] = [];
    luz.brilhar.mockImplementation((p) => { if (p < 80) quedas.push(Date.now()); });
    // O programa chamou 13 ms depois do começo do compasso.
    m.seguir(a, a.inicio + 13);
    vi.advanceTimersByTime(3000);
    expect(quedas.length).toBeGreaterThan(4);
    expect(quedas.map((q) => (q - (1_000_000 - 13)) % 500)).toEqual(quedas.map(() => 0));
    m.parar();
  });
});

describe('andamento vindo do servidor', () => {
  it('servidor que reiniciou não para a luz, e trocar de culto esquece a banda', async () => {
    const a = plano(musica(1), Date.now());
    const respostas: EstadoBanda[] = [{ versao: '5', andamento: a, por: null }, { versao: '0', andamento: null, por: null }];
    const banda = vi.fn(async (_i: string, _c: string, _v: string | undefined, sinal: AbortSignal) => respostas.shift() ?? new Promise<EstadoBanda>((_, nao) => sinal.addEventListener('abort', () => nao(new Error('saiu')))));
    const b = new Banda({ hora: async () => Date.now() + 5000, banda }, id(9));
    b.acompanhar(id(1));
    await vi.waitFor(() => expect(banda).toHaveBeenCalledTimes(3));
    expect(b.andamento).toEqual(a);
    expect(Math.abs(b.agora() - Date.now() - 5000)).toBeLessThan(30);
    expect(banda.mock.calls.map((c) => c[2])).toEqual([undefined, '5', '0']);
    b.acompanhar(null);
    expect(b.andamento).toBeNull();
  });
});

describe('Holyrics', () => {
  const slides = [{ text: 'Música 1' }, { text: 'v1', slide_description: 'Verse 1' }, { text: 'v2', slide_description: 'Verse 1' }, { text: 'r', slide_description: 'Chorus' }];
  /** Chama `seguir` como o programa faz e espera o pedido terminar. */
  const passo = async (h: Holyrics, a: ReturnType<typeof plano> | null, s: number) => {
    h.seguir(a, (a?.inicio ?? 0) + s * 1000);
    await vi.waitFor(() => expect((h as unknown as { ocupado: boolean }).ocupado).toBe(false));
  };

  it('abre a música na contagem e troca o slide um tempo antes de cada parte', async () => {
    const sim = await holyricsSimulado([{ id: '9', title: 'Outra', slides: [] }, { id: '7', title: 'MUSICA 1 (Ao vivo)', slides }]);
    sim.lista = ['7'];
    const h = new Holyrics({ endereco: sim.endereco, token: 'abc' });
    h.usar(culto(musica(1)), null);
    const a = plano(musica(1));
    const vistos: number[] = [];
    for (const s of [-2, -1, 0, 1.4, 1.5, 3.4, 3.5, 5.5, 7.5]) { await passo(h, a, s); vistos.push(sim.atual!.slide); }
    expect(vistos).toEqual([0, 0, 0, 0, 1, 1, 2, 3, 3]);
    expect(sim.feitos.map((f) => f.acao)).toEqual(['ShowSong', 'ActionGoToIndex', 'ActionGoToIndex', 'ActionGoToIndex']);
    expect(h.aviso).toBe('');
    await sim.fechar();
  });
  it('se alguém pôs outra coisa na tela, não mexe até a próxima música', async () => {
    const sim = await holyricsSimulado([{ id: '7', title: 'Música 1', slides }]);
    const h = new Holyrics({ endereco: sim.endereco, token: 'abc' });
    h.usar(culto(musica(1)), null);
    const a = plano(musica(1));
    await passo(h, a, -1);
    sim.atual = { type: 'verse', id: 'x', slide: 0 };
    await passo(h, a, 2);
    await passo(h, a, 6);
    expect(sim.feitos.map((f) => f.acao)).toEqual(['ShowSong']);
    expect(h.aviso).toContain('Outra coisa está na tela');
    await passo(h, null, 0);
    await passo(h, a, 2);
    expect(sim.atual).toMatchObject({ type: 'song', id: '7' });
    await sim.fechar();
  });
  it('diz o que falta: música, token e programa fechado', async () => {
    const sim = await holyricsSimulado([{ id: '7', title: 'Música 1', slides: [{ text: 'sem nome' }] }]);
    const h = new Holyrics({ endereco: sim.endereco, token: 'abc' });
    h.usar(culto(musica(1), musica(2)), null);
    await h.conferir();
    expect(h.aviso).toContain('Não achei no Holyrics: Música 2');
    await passo(h, plano(musica(1)), 2);
    expect(h.aviso).toContain('não dizem de que parte');
    const errado = new Holyrics({ endereco: sim.endereco, token: 'outro' });
    await expect(errado.pedir('GetSongPlaylist')).rejects.toThrow('Confira o token');
    await sim.fechar();
    await expect(h.pedir('GetSongPlaylist')).rejects.toThrow('Sem contato');
  });
  it('sem descrição nos slides, acha a parte pela letra do app', () => {
    const letra = '[Verso]\n[G]Linha [C]um\nlinha dois\n[Refrão]\nCanta, canta\n[Verso 2]\nlinha três\n[Refrão]\ncanta canta';
    const s = (...t: string[]) => t.map((texto) => ({ texto, descricao: null }));
    expect(partesDosSlides(s('Título', 'LINHA UM\nLinha dois', 'Canta, canta!', 'Linha três', 'canta canta'), letra).map((x) => x.parte)).toEqual([null, 'Verso', 'Refrão', 'Verso 2', 'Refrão']);
    expect(partesDosSlides(s('a'), null)).toEqual([{ parte: null, texto: 'a' }]);
  });
  it('com o mesmo título, prefere o intérprete da versão', () => {
    const l = [{ id: '1', title: 'Graça', artist: 'Um' }, { id: '2', title: 'graca', artist: 'Dois' }];
    expect(acharMusica(l, 'Graça', 'dois')?.id).toBe('2');
    expect(acharMusica(l, 'Graça')?.id).toBe('1');
    expect(acharMusica(l, 'Graça maior')).toBeNull();
  });
  it('a letra do app chega pela versão da música', async () => {
    const sim = await holyricsSimulado([{ id: '7', title: 'Música 1', slides: [{ text: 'um' }, { text: 'dois' }] }]);
    const h = new Holyrics({ endereco: sim.endereco, token: 'abc' });
    h.usar(culto(musica(1)), [{ versaoId: id(101), conteudo: '[Verso]\num\n[Refrão]\ndois' } as Letra]);
    const a = plano(musica(1));
    await passo(h, a, -1);
    await passo(h, a, 6);
    expect(sim.atual!.slide).toBe(1);
    await sim.fechar();
  });
});
