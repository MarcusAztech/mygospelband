import type { PerguntaOuvido } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { distanciaEmSons, notaDaRodada, paraRevisar, partitura, sinalDaOpcao } from './treino-ouvido';

const G = [43, 55, 59, 62], C = [48, 55, 60, 64], D = [50, 57, 62, 66];
const pergunta = (tipo: PerguntaOuvido['tipo'], extra: Partial<PerguntaOuvido> = {}): PerguntaOuvido => ({
  id: '1', tipo, pergunta: '?', contexto: '', tonica: null, certa: 1, explicacao: '',
  opcoes: [{ rotulo: 'C', acordes: [C] }, { rotulo: 'D', acordes: [D] }], ...extra,
});

describe('partitura da pergunta', () => {
  it('toca a tônica e, depois de uma pausa, a opção pedida', () => {
    expect(partitura(pergunta('acorde', { tonica: G }), 1)).toEqual([{ notas: G, em: 0, dura: 1.2 }, { notas: D, em: 1.5, dura: 1.8 }]);
  });
  it('sem tônica, começa direto', () => {
    expect(partitura(pergunta('modo'), 0)).toEqual([{ notas: C, em: 0, dura: 1.8 }]);
  });
  it('no caminho, os acordes vêm em seguida, sem buraco', () => {
    const p = pergunta('sequencia', { opcoes: [{ rotulo: 'a', acordes: [G, C, D, G] }, { rotulo: 'b', acordes: [G, D, C, G] }] });
    expect(partitura(p, 0).map((s) => [s.em, s.dura])).toEqual([[0, 1], [1, 1], [2, 1], [3, 1.8]]);
  });
});

describe('resultado da rodada', () => {
  const perguntas = [pergunta('modo'), pergunta('acorde'), pergunta('acorde'), pergunta('sequencia')];
  it('a nota é a parte de acertos', () => {
    expect(notaDaRodada(perguntas, [1, 1, 0, 1])).toBe(75);
    expect(notaDaRodada(perguntas, [1, 1, 1, 1])).toBe(100);
    expect(notaDaRodada(perguntas, [0, 0, 0, 0])).toBe(0);
  });
  it('conta acertos por tipo, na ordem da rodada', () => {
    expect(paraRevisar(perguntas, [1, 1, 0, 0])).toEqual([
      { rotulo: 'Maior ou menor', certas: 1, total: 1 }, { rotulo: 'Reconhecer o acorde', certas: 1, total: 2 }, { rotulo: 'Reconhecer o caminho', certas: 0, total: 1 },
    ]);
  });
});

it('o sinal de cada opção só aparece depois da resposta', () => {
  const p = pergunta('acorde');
  expect([0, 1].map((i) => sinalDaOpcao(p, null, i))).toEqual([null, null]);
  expect([0, 1].map((i) => sinalDaOpcao(p, 0, i))).toEqual(['errada', 'certa']);
  expect([0, 1].map((i) => sinalDaOpcao(p, 1, i))).toEqual([null, 'certa']);
});

it('distância entre notas: uma depois da outra, para cima ou para baixo, ou as duas juntas', () => {
  const pergunta = (sentido: 'sobe' | 'desce' | 'juntas') => ({ base: 60, sentido, opcoes: [{ semitons: 4, rotulo: 'Terça maior' }, { semitons: 7, rotulo: 'Quinta' }] });
  expect(distanciaEmSons(pergunta('sobe'), 1).map((s) => s.notas)).toEqual([[60], [67]]);
  expect(distanciaEmSons(pergunta('desce'), 0).map((s) => s.notas)).toEqual([[60], [56]]);
  expect(distanciaEmSons(pergunta('juntas'), 0).map((s) => s.notas)).toEqual([[60, 64]]);
  const [a, b] = distanciaEmSons(pergunta('sobe'), 0);
  expect(b!.em).toBe(a!.dura);
});
