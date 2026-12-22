import { ler, type Mensagem } from '@mgb/protocolo';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LigacaoModulo, luzesDasTeclas, luzesDosAcordes, luzesDosGolpes } from './modulo';

let saiu: Mensagem[];
const ligar = () => { const l = new LigacaoModulo((b) => saiu.push(ler(b)!)); return l; };
const comandos = (nome: string) => saiu.flatMap((m) => (m.tipo === 'comando' && m.nome === nome ? [m.dados] : []));

beforeEach(() => { saiu = []; vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('mão de cada tecla', () => {
  const esquerda = (n: number[]) => luzesDasTeclas(n).filter((l) => l.alvo === 'mao-esquerda').map((l) => l.nota);
  it('no acorde, só a fundamental grave é da esquerda', () => {
    expect(esquerda([41, 53, 57, 60])).toEqual([41]);
    expect(esquerda([48, 60, 64, 67])).toEqual([48]);
    expect(esquerda([53, 57, 60])).toEqual([]);
  });
  it('nota sozinha abaixo do Dó central é da esquerda', () => {
    expect(esquerda([55])).toEqual([55]);
    expect(esquerda([60])).toEqual([]);
  });
});

it('se apresenta e dá sinal de vida até fechar', () => {
  const l = ligar();
  vi.advanceTimersByTime(1100);
  expect(comandos('ola')).toHaveLength(1);
  expect(comandos('vida')).toHaveLength(2);
  l.fechar();
  vi.advanceTimersByTime(2000);
  expect(comandos('vida')).toHaveLength(2);
});

it('troca só as teclas que mudaram', () => {
  const l = ligar();
  l.acender([60, 64]);
  saiu = [];
  l.acender([64, 67]);
  expect(saiu).toEqual([{ tipo: 'apaga', alvo: 'mao-direita', nota: 60 }, { tipo: 'acende', alvo: 'mao-direita', nota: 67, forca: 100 }]);
  l.fechar();
  expect(saiu.at(-1)).toMatchObject({ tipo: 'apaga', nota: 67 });
});

describe('aula no tempo', () => {
  it('manda as luzes antes e dá a partida no primeiro tempo', () => {
    const l = ligar();
    l.tocar({ bpm: 70, luzes: luzesDosGolpes([{ tempo: 0, peca: 'bumbo' }, { tempo: 1 }, { tempo: 2, peca: 'caixa' }]), inicio: performance.now() + 4000 });
    expect(comandos('roteiro')).toMatchObject([{ eventos: [{ tempo: 0, alvo: 'caixinha', nota: 36 }, { tempo: 2, nota: 38 }] }]);
    vi.advanceTimersByTime(3990);
    expect(comandos('andamento')).toEqual([]);
    vi.advanceTimersByTime(20);
    expect(comandos('andamento')).toEqual([{ bpm: 70, tempos: 4, clique: 0, tocar: true }]);
    l.parar();
    expect(comandos('andamento').at(-1)).toMatchObject({ tocar: false });
    l.fechar();
  });
  it('no 6/8 converte o pulso para semínimas', () => {
    const l = ligar();
    l.tocar({ bpm: 60, compasso: '6/8', luzes: luzesDosAcordes([{ notas: [60], tempo: 0 }, { notas: [62], tempo: 2 }], 4), inicio: performance.now() });
    vi.advanceTimersByTime(5);
    expect(comandos('roteiro')).toMatchObject([{ eventos: [{ tempo: 0 }, { tempo: 3 }] }]);
    expect(comandos('andamento')).toMatchObject([{ bpm: 90, tempos: 3 }]);
    l.fechar();
  });
  it('parar na contagem cancela a partida', () => {
    const l = ligar();
    l.tocar({ bpm: 70, luzes: [], inicio: performance.now() + 1000 });
    l.parar();
    vi.advanceTimersByTime(3000);
    expect(comandos('andamento')).toEqual([]);
    l.fechar();
  });
});

it('módulo desligado no meio não derruba a aula', () => {
  expect(() => new LigacaoModulo(() => { throw new Error('InvalidStateError'); }).fechar()).not.toThrow();
});
