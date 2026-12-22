import { get } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dividirRoteiro, type EventoRoteiro, type Mensagem } from '@mgb/protocolo';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Modulo } from '../src/modulo.js';
import { tocar } from '../src/musico.js';
import { criarServidor, type Acao } from '../src/servidor.js';

const andamento = (x: Partial<Modulo['andamento']> = {}): Mensagem =>
  ({ tipo: 'comando', nome: 'andamento', dados: { bpm: 120, tempos: 4, clique: 0.5, tocar: true, ...x } });
const luz = (tempo: number, nota = 60, duracao = 0.5): EventoRoteiro => ({ tempo, alvo: 'mao-direita', nota, forca: 90, duracao });
const vida: Mensagem = { tipo: 'comando', nome: 'vida', dados: {} };

describe('módulo', () => {
  let enviadas: Mensagem[];
  let m: Modulo;
  const pulsos = () => enviadas.filter((x) => x.tipo === 'relogio' && x.acao === 'pulso').length;
  const acesas = () => [...m.luzes.values()].map((l) => l.nota);

  beforeEach(() => { vi.useFakeTimers(); enviadas = []; m = new Modulo((x) => enviadas.push(x)); });
  afterEach(() => { m.fechar(); vi.useRealTimers(); });

  it('responde ao olá com quem é e as placas ligadas', () => {
    m.receber({ tipo: 'comando', nome: 'ola', dados: { papel: 'app', versao: 1 } });
    expect(enviadas.map((x) => x.tipo === 'comando' && x.nome)).toEqual(['ola', 'placas']);
    expect(m.comApp).toBe(true);
  });

  it('manda 24 pulsos por tempo e não acumula atraso', () => {
    m.receber(andamento());
    vi.advanceTimersByTime(60_000);
    expect(Math.abs(pulsos() - 120 * 24)).toBeLessThanOrEqual(1);
  });

  it('muda o andamento no meio sem pular nem repetir pulso', () => {
    m.receber(andamento({ bpm: 60 }));
    vi.advanceTimersByTime(10_000);
    m.receber(andamento({ bpm: 120 }));
    vi.advanceTimersByTime(10_000);
    expect(Math.abs(pulsos() - (10 + 20) * 24)).toBeLessThanOrEqual(2);
    expect(enviadas.filter((x) => x.tipo === 'relogio' && x.acao === 'inicio')).toHaveLength(1);
  });

  it('segue o roteiro pelo próprio relógio e apaga no fim de cada nota', () => {
    dividirRoteiro([luz(1, 62), luz(0, 60)]).forEach((c) => m.receber(c));
    m.receber(andamento());
    expect(acesas()).toEqual([60]);
    vi.advanceTimersByTime(300);
    expect(acesas()).toEqual([]);
    vi.advanceTimersByTime(250);
    expect(acesas()).toEqual([62]);
  });

  it('nota repetida em seguida não é apagada pela anterior', () => {
    dividirRoteiro([luz(0, 60, 1), luz(0.5, 60, 1)]).forEach((c) => m.receber(c));
    m.receber(andamento());
    vi.advanceTimersByTime(600);
    expect(acesas()).toEqual([60]);
  });

  it('com uma parte do roteiro perdida, fica com o roteiro de antes', () => {
    dividirRoteiro([luz(0, 50)]).forEach((c) => m.receber(c));
    const partes = dividirRoteiro(Array.from({ length: 90 }, (_, i) => luz(i)));
    m.receber(partes[0]!); m.receber(partes[2]!);
    expect(m.roteiro.map((e) => e.nota)).toEqual([50]);
    partes.forEach((c) => m.receber(c));
    expect(m.roteiro).toHaveLength(90);
  });

  it('sem sinal do app apaga as luzes, mas o relógio continua', () => {
    m.receber(vida);
    m.receber({ tipo: 'acende', alvo: 'caixinha', nota: 36, forca: 100 });
    m.receber(andamento());
    vi.advanceTimersByTime(1500);
    expect(acesas()).toEqual([36]);
    vi.advanceTimersByTime(1500);
    expect(acesas()).toEqual([]);
    expect(m.comApp).toBe(false);
    const antes = pulsos();
    vi.advanceTimersByTime(1000);
    expect(pulsos() - antes).toBeGreaterThan(40);
  });

  it('apaga só o alvo pedido', () => {
    m.receber({ tipo: 'acende', alvo: 'mao-direita', nota: 60, forca: 100 });
    m.receber({ tipo: 'acende', alvo: 'mao-esquerda', nota: 60, forca: 100 });
    m.receber({ tipo: 'apaga-tudo', alvo: 'mao-direita' });
    expect([...m.luzes.values()].map((l) => l.alvo)).toEqual(['mao-esquerda']);
  });

  it('devolve a hora do app junto com a dele', () => {
    m.receber({ tipo: 'comando', nome: 'relogio', dados: { pedido: 42 } });
    expect(enviadas[0]).toMatchObject({ nome: 'relogio', dados: { pedido: 42, modulo: expect.any(Number) } });
  });
});

describe('músico de mentira', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('toca o compasso no tempo e recomeça', () => {
    const horas: number[] = [];
    const parar = tocar('teclado', 120, 0, (m) => { if (m.tipo === 'toca') horas.push(Math.round(performance.now())); });
    const zero = Math.round(performance.now());
    vi.advanceTimersByTime(3900);
    parar();
    expect(horas.map((h) => h - zero)).toEqual([0, 500, 1000, 1500, 2000, 2500, 3000, 3500]);
  });

  it('ao parar, solta o que estava soando e cala', () => {
    const recebidas: Mensagem[] = [];
    const parar = tocar('cordas', 120, 0, (m) => recebidas.push(m));
    vi.advanceTimersByTime(400);
    parar();
    vi.advanceTimersByTime(10_000);
    expect(recebidas.filter((m) => m.tipo === 'toca')).toHaveLength(6);
    expect(recebidas.filter((m) => m.tipo === 'solta')).toHaveLength(6);
  });
});

describe('página', () => {
  const agir = vi.fn<(a: Acao) => void>();
  const servidor = criarServidor({ estado: () => ({ ok: true }), agir });
  const abrir = () => new Promise<string>((r) => { servidor.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}`)); });
  afterEach(() => { servidor.close(); agir.mockClear(); });

  it('aceita a ação certa e recusa a errada, a que não é JSON e a de outro endereço', async () => {
    const url = await abrir();
    const mandar = (corpo: string, headers: Record<string, string> = { 'content-type': 'application/json' }) => fetch(`${url}/acao`, { method: 'POST', headers, body: corpo }).then((r) => r.status);
    expect(await mandar('{"acao":"parar"}')).toBe(200);
    expect(await mandar('{"acao":"nota","instrumento":"corda","corda":9,"nota":60,"ligada":true}')).toBe(400);
    expect(await mandar('{"acao":"parar"}', { 'content-type': 'text/plain' })).toBe(415);
    // O fetch não deixa trocar o Host; é o que um site malicioso apontado para 127.0.0.1 mandaria.
    const deFora = await new Promise((r) => { get(`${url}/estado`, { headers: { host: 'site-qualquer.com' } }, (x) => { x.resume(); r(x.statusCode); }); });
    expect(deFora).toBe(403);
    expect(agir).toHaveBeenCalledTimes(1);
  });
});
