import type { FiguraRitmo } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { faseDoPasso, desenhar, descrever, golpesDoRitmo, legenda, notaDoRitmo, retornoDoRitmo, sonsDoRitmo } from './ler-ritmo';
import { avaliarGolpes } from './avaliacao';

/** "4 4 2 2 p4": números são semicolcheias, p é pausa. */
const r = (texto: string) => texto.split(' ').map((x) => ({ dura: Number(x.replace('p', '')), pausa: x.startsWith('p') }) as FiguraRitmo);

describe('desenho', () => {
  it('cada figura fica no lugar em que começa', () => {
    expect(desenhar(r('4 p4 8'), '4/4').itens.map((i) => [i.em, i.pausa, i.aberta, i.ponto])).toEqual([[0, false, false, false], [4, true, false, false], [8, false, true, false]]);
    expect(desenhar(r('6 2 4 4'), '4/4').itens[0]!.ponto).toBe(true);
  });

  it('colcheias do mesmo tempo se ligam; de tempos diferentes, não', () => {
    const d = desenhar(r('2 2 2 4 2 4'), '4/4');
    expect(d.barras).toEqual([{ de: 0, ate: 2, linha: 1 }]);
    expect(d.itens.map((i) => i.bandeiras)).toEqual([0, 0, 1, 0, 1, 0]);
  });

  it('semicolcheias levam duas barras, e a curta depois da pontuada leva meia', () => {
    expect(desenhar(r('1 1 1 1 4 8'), '4/4').barras).toEqual([{ de: 0, ate: 3, linha: 1 }, { de: 0, ate: 3, linha: 2 }]);
    expect(desenhar(r('3 1 4 8'), '4/4').barras).toEqual([{ de: 0, ate: 3, linha: 1 }, { de: 2.4, ate: 3, linha: 2 }]);
  });

  it('no 6/8 as colcheias se ligam de três em três, e a pausa separa', () => {
    expect(desenhar(r('2 2 2 2 2 2'), '6/8').barras).toEqual([{ de: 0, ate: 4, linha: 1 }, { de: 6, ate: 10, linha: 1 }]);
    expect(desenhar(r('p2 2 2 4 2'), '6/8').barras).toEqual([{ de: 2, ate: 4, linha: 1 }]);
    expect(desenhar(r('p2 2 2 4 2'), '6/8').itens.at(-1)!.bandeiras).toBe(1);
  });

  it('a contagem mostra todos os tempos, e o "e" só onde tem nota', () => {
    expect(desenhar(r('2 2 4 p2 2 4'), '4/4').contagem).toEqual([
      { em: 0, texto: '1' }, { em: 2, texto: 'e' }, { em: 4, texto: '2' }, { em: 8, texto: '3' }, { em: 10, texto: 'e' }, { em: 12, texto: '4' }]);
    expect(desenhar(r('6 4 2'), '6/8').contagem.map((c) => c.texto)).toEqual(['1', '2', '3', '4', '5', '6']);
  });
});

it('quem usa leitor de tela ouve as figuras na ordem', () => {
  expect(descrever(r('4 p4 6 2'))).toBe('semínima, pausa de semínima, semínima pontuada, colcheia');
});

it('os golpes contam no pulso do metrônomo e atravessam a barra do compasso', () => {
  expect(golpesDoRitmo([r('4 p4 8'), r('2 2 4 8')], '4/4').map((g) => g.tempo)).toEqual([0, 2, 4, 4.5, 5, 6]);
  expect(golpesDoRitmo([r('6 4 2'), r('6 6')], '6/8').map((g) => Math.round(g.tempo * 100) / 100)).toEqual([0, 1, 1.67, 2, 3]);
});

it('ao ouvir, cada nota dura o que está escrito e a pausa fica muda', () => {
  // 60 por minuto: cada semínima dura 1 segundo.
  expect(sonsDoRitmo(r('4 p4 8'), '4/4', 60).map((s) => [s.em, s.dura])).toEqual([[0, 0.9], [2, 1.9]]);
});

it('a legenda ensina só as figuras que aparecem, contadas em tempos', () => {
  expect(legenda(r('4 2 2 p4 4'), '4/4')).toEqual([
    { figura: { dura: 2, pausa: false }, texto: 'colcheia: meio tempo' },
    { figura: { dura: 4, pausa: false }, texto: 'semínima: 1 tempo' },
    { figura: { dura: 4, pausa: true }, texto: 'pausa de semínima: 1 tempo sem tocar' }]);
  expect(legenda(r('6 4 2'), '6/8').map((l) => l.texto)).toEqual(['colcheia: 1 dos seis', 'semínima: 2 dos seis', 'semínima pontuada: 3 dos seis']);
});

describe('retorno', () => {
  const golpes = golpesDoRitmo([r('4 4 4 4'), r('4 4 4 4')], '4/4');
  const avaliar = (toques: number[]) => retornoDoRitmo(avaliarGolpes(60, golpes, 0, toques.map((t) => ({ t }))), golpes.length);
  const certos = golpes.map((g) => g.tempo * 1000);
  it.each([
    ['cravado', certos, /Leu e tocou certo/],
    ['nada', [], /Não senti nenhum toque/],
    ['faltando', certos.slice(0, 5), /Faltaram 3 de 8 notas/],
    ['demais', [...certos, 300, 1500, 2500], /3 toques a mais/],
    ['cedo', certos.map((t) => t - 80), /adiantou 80 ms/],
    ['tarde', certos.map((t) => t + 80), /atrasou 80 ms/],
  ])('%s', (_, toques, esperado) => expect(avaliar(toques)).toMatch(esperado));
});

it('exercício pulado não entra na nota da rodada', () => {
  expect(notaDoRitmo([100, null, 50])).toBe(75);
  expect(notaDoRitmo([null, null])).toBeNull();
});

describe('repetir o ritmo', () => {
  it('conta, toca a chamada e só então passa a vez', () => {
    // 4/4: oito passos por compasso, um de contagem e um de chamada.
    expect([-16, -9, -8, -1, 0, 7].map((passo) => faseDoPasso(passo, 8))).toEqual(['contando', 'contando', 'ouvindo', 'ouvindo', 'tocando', 'tocando']);
    expect([-8, -1, 0].map((passo) => faseDoPasso(passo, 0))).toEqual(['contando', 'contando', 'tocando']);
  });
  it('o retorno fala em repetir, e não em ler', () => {
    const golpes = golpesDoRitmo([r('4 4 4 4')], '4/4');
    const feito = avaliarGolpes(60, golpes, 0, golpes.map((g) => ({ t: g.tempo * 1000 })));
    expect(retornoDoRitmo(feito, 4, 'Repetiu')).toBe('Repetiu certo, no tempo.');
    expect(retornoDoRitmo(avaliarGolpes(60, golpes, 0, golpes.map((g) => ({ t: g.tempo * 1000 + 80 }))), 4, 'Repetiu')).toMatch(/^Repetiu certo, mas atrasou 80 ms/);
  });
});
