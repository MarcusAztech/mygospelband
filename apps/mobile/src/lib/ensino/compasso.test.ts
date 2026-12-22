import { describe, expect, it } from 'vitest';
import { avaliarAcompanhamento } from './avaliacao';
import { medida, medidaDoExercicio, temDesenho } from './compasso';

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

describe('semicolcheias', () => {
  it('na grade fina, cada tempo se divide em quatro e o clique continua um por tempo', () => {
    const m = medida('4/4', true);
    expect(m.rotulos.slice(0, 8)).toEqual(['1', 'i', 'e', 'a', '2', 'i', 'e', 'a']);
    expect(m).toMatchObject({ passosPorTempo: 4, passosPorCompasso: 16, passosDaContagem: 16, cliquesDaContagem: 4 });
    expect([0, 1, 2, 4, 15, 16].map(m.clique)).toEqual(['forte', null, null, 'fraco', null, 'forte']);
    expect([-16, -12, 0, 3, 7, 15].map(m.numero)).toEqual([1, 2, 1, 1, 2, 4]);
  });
  it('só fica fina quando algum golpe cai no meio de uma colcheia', () => {
    const passos = (tempos: number[], compasso?: '4/4' | '6/8') => medidaDoExercicio({ compasso, golpes: tempos.map((tempo) => ({ tempo })) }).passosPorCompasso;
    expect(passos([0, 0.5, 1.5])).toBe(8);
    expect(passos([0, 0.75])).toBe(16);
    expect(passos([0, 1 / 3, 2 / 3], '6/8')).toBe(6);
    expect(medidaDoExercicio({ acordes: [{ tempo: 0 }, { tempo: 3.75 }] }).passosPorCompasso).toBe(16);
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

  describe('a tecla que se repete pode ficar presa', () => {
    const comum = [{ nome: 'C', notas: [60, 64, 67], tempo: 0 }, { nome: 'Em', notas: [59, 64, 67], tempo: 4 }];
    const troca = (toques: { nota: number; t: number; solta?: true }[]) => avaliarAcompanhamento(60, comum, 0, toques);
    it('só a nota nova precisa ser tocada na troca', () => {
      const r = troca([...juntas([60, 64, 67], 0), { nota: 60, t: 3950, solta: true }, { nota: 59, t: 4000 }]);
      expect(r).toMatchObject({ nota: 100, porAcorde: [{}, { desvio: 0 }] });
      expect(r.porAcorde[1]!.problema).toBeUndefined();
    });
    it('tecla solta antes da troca falta no acorde', () => {
      const r = troca([...juntas([60, 64, 67], 0), { nota: 64, t: 3000, solta: true }, { nota: 59, t: 4000 }]);
      expect(r.porAcorde[1]!.problema).toBe('nota a menos');
      expect(r.retorno).toContain('Em');
    });
    it('só segurar, sem tocar nada na troca, não vale o acorde', () => {
      expect(troca(juntas([60, 64, 67], 0)).porAcorde[1]!.desvio).toBeNull();
    });
    it('soltar a mão não conta como toque a mais', () => {
      const soltas = [60, 64, 67].map((nota) => ({ nota, t: 2000, solta: true as const }));
      expect(troca([...juntas([60, 64, 67], 0), ...soltas, ...juntas([59, 64, 67], 4000)]).nota).toBe(100);
    });
  });
});

describe('a música inteira vai além do tempo 1', () => {
  it('com batida ou levada, sim; só com o começo de cada compasso, não', () => {
    expect(temDesenho({ compasso: '4/4', golpes: [{ tempo: 0 }, { tempo: 4 }] })).toBe(false);
    expect(temDesenho({ compasso: '4/4', golpes: [{ tempo: 0 }, { tempo: 2 }] })).toBe(true);
    expect(temDesenho({ compasso: '6/8', golpes: [{ tempo: 0 }, { tempo: 2 }] })).toBe(false);
    expect(temDesenho({ compasso: '6/8', golpes: [{ tempo: 0 }, { tempo: 2 / 3 }] })).toBe(true);
  });
});
