import { describe, expect, it } from 'vitest';
import { dizerMaos, limitesDoTeclado, notaEm, poseNoTeclado, xDaTecla, xDosDedos } from './pose-no-teclado';

const direita = { 60: 1, 62: 2, 64: 3, 65: 1, 67: 2, 69: 3, 71: 4, 72: 5 };

describe('teclas no espaço', () => {
  it('cada branca ocupa um lugar e a preta fica entre duas', () => {
    expect(xDaTecla(62) - xDaTecla(60)).toBe(1);
    expect(xDaTecla(65) - xDaTecla(64)).toBe(1);
    expect(xDaTecla(72) - xDaTecla(60)).toBe(7);
    expect(xDaTecla(61)).toBe((xDaTecla(60) + xDaTecla(62)) / 2);
  });
  it('acha a tecla de um ponto: as pretas só no fundo', () => {
    expect(notaEm(xDaTecla(61), 2)).toBe(61);
    expect(notaEm(xDaTecla(61) + 0.1, 5.5)).toBe(62);
    expect(notaEm(xDaTecla(64), 2)).toBe(64);
    expect(notaEm(xDaTecla(64), 9)).toBeNull();
  });
  it('mostra oitavas inteiras, pelo menos duas', () => {
    expect(limitesDoTeclado([60, 64, 67])).toEqual([60, 83]);
    expect(limitesDoTeclado([43, 60, 64])).toEqual([36, 71]);
  });
});

describe('poseNoTeclado', () => {
  it('acorde: a direita aperta todas com o dedo de cada uma', () => {
    expect(poseNoTeclado([60, 64, 67], { 60: 1, 64: 3, 67: 5 })).toEqual({
      apertadas: [60, 64, 67], maos: [{ mao: 'direita', dedos: { 1: 60, 3: 64, 5: 67 } }],
    });
  });
  it('com o grave longe, ele é da esquerda', () => {
    expect(poseNoTeclado([43, 62, 67, 71], { 43: 5, 62: 1, 67: 3, 71: 5 }).maos).toEqual([
      { mao: 'esquerda', dedos: { 5: 43 } }, { mao: 'direita', dedos: { 1: 62, 3: 67, 5: 71 } },
    ]);
  });
  it('ouvindo, a mão fica no lugar e só a nota da vez desce', () => {
    const p = poseNoTeclado([60, 62, 64, 65, 67], { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 }, { agora: [64] });
    expect(p.apertadas).toEqual([64]);
    expect(p.maos[0]!.dedos).toEqual({ 1: 60, 2: 62, 3: 64, 4: 65, 5: 67 });
  });
  it('na escala, a mão anda quando o polegar passa por baixo', () => {
    const notas = Object.keys(direita).map(Number);
    expect(poseNoTeclado(notas, direita, { agora: [64] }).maos[0]!.dedos).toEqual({ 1: 60, 2: 62, 3: 64 });
    expect(poseNoTeclado(notas, direita, { agora: [65] }).maos[0]!.dedos).toEqual({ 1: 65, 2: 67, 3: 69, 4: 71, 5: 72 });
  });
  it('parada, a escala mostra a primeira posição e não aperta nada', () => {
    const p = poseNoTeclado(Object.keys(direita).map(Number), direita);
    expect(p.maos[0]!.dedos).toEqual({ 1: 60, 2: 62, 3: 64 });
    expect(p.apertadas).toEqual([]);
  });
  it('na mão esquerda, o mindinho fica no grave', () => {
    expect(poseNoTeclado([48, 50, 52, 53, 55], { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 }, { mao: 'esquerda' }).maos)
      .toEqual([{ mao: 'esquerda', dedos: { 5: 48, 4: 50, 3: 52, 2: 53, 1: 55 } }]);
  });
  it('sem saber os dedos, não inventa a mão: só abaixa as teclas', () => {
    expect(poseNoTeclado([60, 61, 62], null)).toEqual({ apertadas: [60, 61, 62], maos: [] });
  });
});

describe('xDosDedos', () => {
  it('quem não toca descansa entre os vizinhos, uma tecla para cada', () => {
    const x = xDosDedos({ mao: 'direita', dedos: { 1: 60, 3: 64, 5: 67 } });
    expect(x[2]).toBe(xDaTecla(62));
    expect(x[4]).toBe(xDaTecla(65));
  });
  it('para fora, segue de tecla em tecla, para o lado certo de cada mão', () => {
    expect(xDosDedos({ mao: 'direita', dedos: { 1: 60 } })[5]).toBe(xDaTecla(67));
    expect(xDosDedos({ mao: 'esquerda', dedos: { 5: 48 } })[1]).toBe(xDaTecla(55));
  });
});

it('no exercício, diz também o que já foi acertado e a tecla errada', () => {
  const nome = (n: number) => ({ 60: 'Dó', 62: 'Ré', 64: 'Mi' })[n] ?? '?';
  expect(dizerMaos({ apertadas: [60, 64], maos: [], certas: [60], errada: 62 }, nome)).toBe('Teclas apertadas: Dó, Mi. Já tocadas: Dó. Tecla errada: Ré.');
});

it('diz em voz alta o que cada mão faz', () => {
  const nome = (n: number) => ({ 0: 'Sol', 7: 'Ré' })[(n - 43) % 12] ?? 'Si';
  expect(dizerMaos(poseNoTeclado([43, 62, 71], { 43: 5, 62: 1, 71: 5 }), nome)).toBe('Mão esquerda: dedo 5 em Sol. Mão direita: dedo 1 em Ré, dedo 5 em Si.');
  expect(dizerMaos(poseNoTeclado([43], null), nome)).toBe('Teclas apertadas: Sol.');
});

it('com o grave perto, as duas mãos aparecem quando quem chama diz', () => {
  expect(poseNoTeclado([59, 62, 67, 71], { 59: 5, 62: 1, 67: 3, 71: 5 }, { duasMaos: true }).maos).toEqual([
    { mao: 'esquerda', dedos: { 5: 59 } }, { mao: 'direita', dedos: { 1: 62, 3: 67, 5: 71 } },
  ]);
});
