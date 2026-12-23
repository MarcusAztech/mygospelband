import { describe, expect, it } from 'vitest';
import { AFINACAO_BAIXO } from '../musicas/acorde';
import { dedosDaLinha, ESTILOS_DA_LINHA, linhaDeBaixo, notaNaVez, sonsComALinha } from './linha-de-baixo';

const nomes = (acordes: string, ...resto: [Parameters<typeof linhaDeBaixo>[1], Parameters<typeof linhaDeBaixo>[2]]) =>
  linhaDeBaixo(acordes.split(' '), ...resto).map((c) => c.map((n) => n.nome).join(' '));

describe('linhaDeBaixo', () => {
  it('fundamental: a nota da cifra, junto com o bumbo', () => {
    expect(nomes('C G', 'fundamental', '4/4')).toEqual(['Dó Dó', 'Sol Sol']);
    expect(linhaDeBaixo(['C'], 'fundamental', '4/4')[0]!.map((n) => n.tempo)).toEqual([0, 2]);
  });

  it('quinta e oitava usam a mesma forma das aulas em qualquer acorde', () => {
    expect(nomes('C', 'oitava', '4/4')).toEqual(['Dó Dó Sol']);
    const casas = (a: string) => linhaDeBaixo([a], 'oitava', '4/4')[0]!.map((n) => [n.corda, n.casa]);
    expect(casas('C')).toEqual([[3, 3], [1, 5], [2, 5]]);
    expect(casas('G')).toEqual([[4, 3], [2, 5], [3, 5]]);
  });

  it('a quinta segue o acorde: diminuta e aumentada não levam a justa', () => {
    expect(nomes('Bm7(b5)', 'quinta', '4/4')).toEqual(['Si Fá']);
    expect(nomes('Caug', 'quinta', '4/4')).toEqual(['Dó Sol#']);
  });

  it('na cifra com barra, o baixo é a nota da barra e a outra é a do acorde', () => {
    expect(nomes('D/F#', 'quinta', '4/4')).toEqual(['Fá# Ré']);
  });

  it('passagem: a última nota é vizinha da próxima, de preferência dentro dos acordes da música', () => {
    // A última nota chega pelo lado de onde o baixo vem.
    const ultimas = (acordes: string) => nomes(acordes, 'passagem', '4/4').map((c) => c.split(' ').at(-1));
    expect(ultimas('G D Em C')).toEqual(['Dó', 'Fá#', 'Si', 'Lá']);
    // De C para F o baixo desce da casa 3 para a 1 da corda grossa: chega por cima.
    expect(ultimas('C F')[0]).toBe('Sol');
    expect(nomes('C Am F G', 'passagem', '4/4')[0]!.split(' ').at(-1)).toBe('Si');
  });

  it('a passagem também liga o fim ao começo, e acorde repetido não precisa dela', () => {
    expect(nomes('G C', 'passagem', '4/4')[1]!.split(' ').at(-1)).toBe('Lá');
    const [a] = linhaDeBaixo(['C', 'C', 'F'], 'passagem', '4/4');
    expect(a!.some((n) => n.passagem)).toBe(false);
  });

  it('toda nota cabe no braço e no compasso, e a posição dá a nota certa', () => {
    const acordes = ['C', 'C#m', 'D7', 'Eb', 'E', 'F#m7(b5)', 'G/B', 'Ab', 'A/C#', 'Bb7M', 'Bdim', 'C/Bb', 'E/G#'];
    for (const estilo of ESTILOS_DA_LINHA) for (const [compasso, tempos] of [['4/4', 4], ['3/4', 3], ['6/8', 2]] as const) {
      const linha = linhaDeBaixo(acordes, estilo, compasso);
      expect(linha).toHaveLength(acordes.length);
      for (const notas of linha) {
        expect(notas[0]!.tempo).toBe(0);
        for (const n of notas) {
          expect(AFINACAO_BAIXO[4 - n.corda]! + n.casa).toBe(n.nota);
          expect(n.casa).toBeGreaterThanOrEqual(0);
          expect(n.casa).toBeLessThanOrEqual(9);
          expect(n.tempo).toBeLessThan(tempos);
        }
      }
    }
  });
});

it('a banda toca a linha no lugar do baixo dela, ou deixa para a pessoa', () => {
  const linha = linhaDeBaixo(['C'], 'oitava', '4/4')[0]!;
  const notas = (tocaLinha: boolean) => sonsComALinha('C', linha, 60, '4/4', tocaLinha).flatMap((s) => ('nota' in s && s.volume > 0.1 ? [[s.em, s.nota]] : []));
  expect(notas(true)).toEqual([[0, 36], [2, 48], [3, 43]]);
  expect(notas(false)).toEqual([]);
});

it('a nota que soa é a última que já começou', () => {
  const linha = linhaDeBaixo(['C'], 'oitava', '4/4')[0]!;
  expect([0, 1.9, 2, 3.5].map((t) => notaNaVez(linha, t))).toEqual([0, 0, 1, 2]);
});

it('acorde que dura menos: a fundamental na entrada e a nota do estilo no último tempo dele', () => {
  const linha = (estilo: Parameters<typeof linhaDeBaixo>[1]) => linhaDeBaixo(['C', 'F', 'G'], estilo, '4/4', [2, 2, 4]).map((c) => c.map((n) => [n.nome, n.tempo]));
  expect(linha('quinta').slice(0, 2)).toEqual([[['Dó', 0], ['Sol', 1]], [['Fá', 0], ['Dó', 1]]]);
  expect(linha('fundamental')).toEqual([[['Dó', 0]], [['Fá', 0]], [['Sol', 0], ['Sol', 2]]]);
  expect(linhaDeBaixo(['C', 'F'], 'passagem', '3/4', [2, 1])[1]).toHaveLength(1);
});

describe('dedosDaLinha', () => {
  const dedos = (acorde: string, estilo: Parameters<typeof linhaDeBaixo>[1]) => dedosDaLinha(linhaDeBaixo([acorde], estilo, '4/4')[0]!);
  it('a forma da oitava: indicador na fundamental, anelar na quinta e mindinho na oitava', () => {
    // Na ordem em que soam: fundamental, oitava, quinta.
    for (const acorde of ['C', 'G', 'F', 'F#']) expect(dedos(acorde, 'oitava')).toEqual([1, 4, 3]);
  });
  it('com a fundamental solta, a mão fica no começo do braço', () => {
    expect(dedos('E', 'oitava')).toEqual([null, 3, 2]);
  });
  it('nunca repete o dedo em dois lugares nem passa do mindinho', () => {
    for (const estilo of ESTILOS_DA_LINHA) for (const notas of linhaDeBaixo(['C', 'Am', 'F', 'G', 'D/F#', 'Bb', 'E', 'C#m', 'Bm7(b5)'], estilo, '4/4')) {
      const d = dedosDaLinha(notas);
      if (!d) continue;
      const lugares = new Map(notas.flatMap((n, i) => (d[i] ? [[`${n.corda}/${n.casa}`, d[i]]] : [])));
      expect(new Set(lugares.values()).size).toBe(lugares.size);
      expect(Math.max(0, ...lugares.values())).toBeLessThanOrEqual(4);
    }
  });
  it('quando a mão precisa andar, não diz dedo', () => {
    expect(dedosDaLinha([{ corda: 4, casa: 1 }, { corda: 3, casa: 7 }])).toBeNull();
  });
});
