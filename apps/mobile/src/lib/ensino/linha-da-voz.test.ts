import { describe, expect, it } from 'vitest';
import { criarLinha, faixaDaLinha, fraseDaNota, notaSegurada, type Ponto, tracosDaLinha } from './linha-da-voz';

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Uma leitura a cada 20 ms, como o microfone entrega. */
const cantar = (duraMs: number, altura: (t: number) => number | null, de = 0): Ponto[] =>
  Array.from({ length: duraMs / 20 }, (_, i) => ({ t: de + i * 20, midi: altura(i * 20) }));

describe('criarLinha', () => {
  it('ignora o salto solto de oitava e abre buraco no silêncio', () => {
    const ler = criarLinha();
    let pontos: Ponto[] = [];
    [57, 57, 57, 69, 57, 57].forEach((m, i) => { pontos = ler(i * 20, hz(m)); });
    expect(pontos.every((p) => p.midi !== null && Math.abs(p.midi - 57) < 0.01)).toBe(true);
    for (let i = 6; i < 12; i++) pontos = ler(i * 20, null);
    expect(pontos.at(-1)!.midi).toBeNull();
  });

  it('esquece o que é velho', () => {
    const ler = criarLinha();
    ler(0, hz(57));
    expect(ler(60_000, hz(57)).map((p) => p.t)).toEqual([60_000]);
  });
});

describe('faixaDaLinha', () => {
  it('fica parada enquanto a voz cabe e anda só o preciso', () => {
    const faixa = faixaDaLinha(cantar(200, () => 57), null);
    expect(faixa.de).toBeLessThan(57);
    expect(faixa.ate).toBeGreaterThan(57);
    expect(faixaDaLinha(cantar(200, () => 59), faixa)).toEqual(faixa);
    const acima = faixaDaLinha(cantar(200, () => faixa.ate + 2), faixa);
    expect(acima.ate).toBe(faixa.ate + 3);
    expect(acima.ate - acima.de).toBe(faixa.ate - faixa.de);
  });

  it('segue a voz de agora quando a melodia não cabe inteira', () => {
    const subida = [...cantar(200, () => 48), ...cantar(200, () => 72, 200)];
    const faixa = faixaDaLinha(subida, null);
    expect(faixa.de).toBeLessThan(72);
    expect(faixa.ate).toBeGreaterThan(72);
  });
});

describe('tracosDaLinha', () => {
  it('desenha um traço para cada trecho cantado, com o mais novo na direita', () => {
    const pontos = [...cantar(100, () => 57), ...cantar(300, () => null, 100), ...cantar(100, () => 59, 400)];
    const tracos = tracosDaLinha(pontos, { de: 52, ate: 62 }, { largura: 100, altura: 100, mostraMs: 1000 });
    expect(tracos).toHaveLength(2);
    expect(tracos[1]!.at(-1)).toEqual({ x: 100, y: 30 });
    expect(tracos[0]![0]!.y).toBe(50);
  });
});

describe('notaSegurada', () => {
  it('mede a última nota longa, sem contar a chegada', () => {
    const pontos = [...cantar(200, (t) => 55 + t / 100), ...cantar(3000, () => 57.05, 200), ...cantar(200, () => null, 3200)];
    const nota = notaSegurada(pontos)!;
    expect(nota.nota).toBe(57);
    expect(nota.segundos).toBeCloseTo(3, 0);
    expect(nota.jeito).toBe('firme');
  });

  it('nota curta ou passeio de notas não conta', () => {
    expect(notaSegurada(cantar(800, () => 57))).toBeNull();
    expect(notaSegurada(cantar(3000, (t) => 50 + t / 300))).toBeNull();
  });

  it('percebe a nota que cai, a que sobe e a que mora fora do lugar', () => {
    expect(notaSegurada(cantar(3000, (t) => 57 - (t / 3000) * 0.6))!.jeito).toBe('caiu');
    expect(notaSegurada(cantar(3000, (t) => 57 + (t / 3000) * 0.6))!.jeito).toBe('subiu');
    expect(notaSegurada(cantar(3000, () => 56.7))!.jeito).toBe('baixa');
    expect(notaSegurada(cantar(3000, () => 57.3))!.jeito).toBe('alta');
  });

  it('vibrato em volta da nota é voz firme', () => {
    expect(notaSegurada(cantar(3000, (t) => 57 + 0.4 * Math.sin((t / 1000) * 2 * Math.PI * 5.5)))!.jeito).toBe('firme');
  });

  it('com nota marcada, compara com ela em qualquer oitava', () => {
    expect(notaSegurada(cantar(3000, () => 57), 69)!.jeito).toBe('firme');
    expect(notaSegurada(cantar(3000, () => 55), 57)!.jeito).toBe('outra');
    // Meio tom quase inteiro abaixo ainda é a nota marcada, baixa.
    expect(notaSegurada(cantar(3000, () => 56.4), 57)).toMatchObject({ nota: 57, jeito: 'baixa' });
  });
});

describe('fraseDaNota', () => {
  it('diz a nota, o tempo e o que fazer', () => {
    expect(fraseDaNota({ nota: 57, segundos: 3.04, jeito: 'firme' })).toBe('Você segurou o Lá por 3 segundos, firme e no lugar.');
    expect(fraseDaNota({ nota: 57, segundos: 2.5, jeito: 'caiu' })).toMatch(/2,5 segundos.*caindo/);
    expect(fraseDaNota({ nota: 55, segundos: 2, jeito: 'outra' }, 57)).toMatch(/Sol.*marcada é o Lá/);
  });
});
