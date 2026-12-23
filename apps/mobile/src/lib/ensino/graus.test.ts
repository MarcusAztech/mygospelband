import type { GrauDoTom } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { acendem, emSequencia, explicarGrau, falar, montarPerguntas } from './graus';

const grau = (numero: number, romano: string, acorde: string, papel: GrauDoTom['papel'] = 'repouso'): GrauDoTom => ({ numero, romano, acorde, papel, notas: [60, 64, 67] });
const G = [grau(1, 'I', 'G'), grau(2, 'ii', 'Am', 'preparacao'), grau(3, 'iii', 'Bm'), grau(4, 'IV', 'C', 'preparacao'),
  grau(5, 'V', 'D', 'tensao'), grau(6, 'vi', 'Em'), grau(7, 'vii°', 'F#°', 'tensao')];

describe('graus no app', () => {
  it('explica o grau com o acorde e o papel', () => {
    expect(explicarGrau(G[0]!, 'G')).toBe('G é o I de G: a casa. A música costuma terminar aqui.');
    expect(explicarGrau(G[4]!, 'G')).toBe('D é o V de G: tensão. O ouvido pede para voltar à casa.');
    expect(explicarGrau(grau(5, 'v', 'Bm', 'tensao'), 'Em')).toBe('Bm é o v de Em: tensão. Muitas músicas trocam por B maior, que puxa mais para a casa.');
  });

  it('o leitor de tela fala o algarismo por extenso', () => {
    expect(falar(G[1]!)).toBe('2º grau, menor, Am');
    expect(falar(G[6]!)).toBe('7º grau, diminuto, F#°');
    expect(falar(G[3]!)).toBe('4º grau, maior, C');
  });

  it('toca um acorde por segundo, e o último soa mais', () => {
    expect(emSequencia([[60], [62], [64]].map((notas) => ({ notas })))).toEqual([
      { notas: [60], em: 0, dura: 1 }, { notas: [62], em: 1, dura: 1 }, { notas: [64], em: 2, dura: 1.8 },
    ]);
  });

  it('pergunta nos dois sentidos, com uma só resposta certa e sem repetir', () => {
    for (let i = 0; i < 50; i++) {
      const perguntas = montarPerguntas('G', G);
      expect(perguntas).toHaveLength(6);
      expect(new Set(perguntas.map((p) => p.pergunta)).size).toBe(6);
      for (const p of perguntas) {
        expect(new Set(p.opcoes).size).toBe(4);
        const g = G.find((x) => p.pergunta.startsWith(`Em G, qual acorde é o ${x.romano}?`) || p.pergunta.startsWith(`Em G, que grau é ${x.acorde}?`))!;
        expect([g.acorde, g.romano]).toContain(p.opcoes[p.certa]);
      }
      expect(perguntas.filter((p) => p.pergunta.includes('qual acorde'))).toHaveLength(3);
    }
  });
});

it('quando cada acorde do caminho acende, junto com o som dele', () => {
  const caminho = [{ acorde: 'G', notas: [55] }, { acorde: 'D', notas: [50] }];
  expect(acendem(caminho)).toEqual([{ acorde: 'G', em: 0 }, { acorde: 'D', em: 1 }]);
  expect(acendem(caminho).map((a) => a.em)).toEqual(emSequencia(caminho).map((s) => s.em));
});
