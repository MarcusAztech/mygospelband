import { describe, expect, it } from 'vitest';
import { avaliarAcompanhamento } from './avaliacao';
import { medida } from './compasso';

describe('compasso', () => {
  it('4/4 conta quatro tempos em meios tempos', () => {
    const m = medida(undefined);
    expect(m.rotulos).toEqual(medida('4/4').rotulos);
    expect(m.rotulos).toEqual(['1', 'e', '2', 'e', '3', 'e', '4', 'e']);
    expect([0, 1, 2, 7, 8].map(m.numero)).toEqual([1, 1, 2, 4, 1]);
    // Na contagem o passo é negativo e também conta 1, 2, 3, 4.
    expect([-8, -6, -1].map(m.numero)).toEqual([1, 2, 4]);
    expect([0, 1, 2, 8].map(m.clique)).toEqual(['forte', null, 'fraco', 'forte']);
  });

  it('6/8 conta seis colcheias com apoio no 1 e no 4', () => {
    const m = medida('6/8');
    expect(m.rotulos).toEqual(['1', '2', '3', '4', '5', '6']);
    expect([-6, -1, 0, 5, 6].map(m.numero)).toEqual([1, 6, 1, 6, 1]);
    expect([0, 1, 2, 3, 4, 5].map(m.clique)).toEqual(['forte', 'fraco', 'fraco', 'forte', 'fraco', 'fraco']);
    expect(m.passosPorTempo).toBe(3);
  });

  it('3/4, 5/4 e 12/8 seguem a mesma conta', () => {
    expect(medida('3/4').rotulos).toEqual(['1', 'e', '2', 'e', '3', 'e']);
    expect([0, 2, 4, 6].map(medida('3/4').clique)).toEqual(['forte', 'fraco', 'fraco', 'forte']);
    expect(medida('5/4').cliquesDaContagem).toBe(5);
    expect(medida('12/8')).toMatchObject({ passosPorTempo: 3, passosPorCompasso: 12, cliquesDaContagem: 12 });
  });

  it('no 2/4 a contagem dura dois compassos, para dar tempo de entrar', () => {
    expect(medida('2/4')).toMatchObject({ passosPorCompasso: 4, passosDaContagem: 8, cliquesDaContagem: 4 });
    expect(medida('4/4').passosDaContagem).toBe(8);
  });
});

describe('acordes no tempo', () => {
  const acordes = [{ nome: 'C', notas: [60, 64, 67], tempo: 0 }, { nome: 'G', notas: [55, 59, 62], tempo: 4 }];
  const juntas = (notas: number[], t: number) => notas.map((nota, i) => ({ nota, t: t + i * 5 }));
  // 60 bpm: o Sol entra em 4000 ms.
  const avaliar = (toques: { nota?: number; t: number }[]) => avaliarAcompanhamento(60, acordes, 0, toques);

  it('acordes certos na hora valem 100, em qualquer inversão', () => {
    expect(avaliar([...juntas([60, 64, 67], 0), ...juntas([55, 59, 62], 4000)]).nota).toBe(100);
    expect(avaliar([...juntas([52, 55, 60], 0), ...juntas([59, 62, 67], 4000)]).nota).toBe(100);
  });
  it('acorde errado aparece pelo nome', () => {
    const r = avaliar([...juntas([60, 64, 67], 0), ...juntas([60, 64, 67], 4000)]);
    expect(r.nota).toBeLessThan(70);
    expect(r.retorno).toContain('G');
  });
  it('troca atrasada perde ponto e diz quanto', () => {
    const r = avaliar([...juntas([60, 64, 67], 120), ...juntas([55, 59, 62], 4120)]);
    expect(r.nota).toBeLessThan(70);
    expect(r.retorno).toContain('atrasou');
  });
  it('sem tocar nada vale 0', () => {
    expect(avaliar([])).toMatchObject({ nota: 0, retorno: expect.stringContaining('Não ouvi') });
  });
  it('na tela, um toque vale o acorde inteiro', () => {
    expect(avaliar([{ t: 0 }, { t: 4010 }]).nota).toBe(100);
  });
  it('golpes fora da hora descontam', () => {
    expect(avaliar([...juntas([60, 64, 67], 0), ...juntas([60, 64, 67], 2000), ...juntas([55, 59, 62], 4000)]).nota).toBeLessThan(100);
  });
});
