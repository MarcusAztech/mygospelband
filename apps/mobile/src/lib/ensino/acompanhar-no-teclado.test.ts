import { describe, expect, it } from 'vitest';
import { medida } from './compasso';
import { dizerTroca, JEITOS_DO_TECLADO, maosDosAcordes, queFicam, sonsDasMaos, teclasDaVez, toquesDoCompasso } from './acompanhar-no-teclado';

describe('maosDosAcordes', () => {
  it('perto: a mão direita anda o mínimo e a esquerda leva o baixo', () => {
    const maos = maosDosAcordes(['C', 'F', 'G', 'C'], true);
    expect(maos.map((m) => m.direita).slice(0, 2)).toEqual([[60, 64, 67], [60, 65, 69]]);
    expect(maos.map((m) => m.esquerda)).toEqual([48, 53, 55, 48]);
    const andou = (l: number[][]) => l.slice(1).reduce((s, d, i) => s + d.reduce((x, n, k) => x + Math.abs(n - l[i]![k]!), 0), 0);
    expect(andou(maos.map((m) => m.direita))).toBeLessThan(andou(maosDosAcordes(['C', 'F', 'G', 'C'], false).map((m) => m.direita)));
  });
  it('sem procurar o caminho curto, todo acorde começa pela nota que dá nome a ele', () => {
    expect(maosDosAcordes(['C', 'G'], false).map((m) => m.direita)).toEqual([[60, 64, 67], [67, 71, 74]]);
  });
  it('com barra, a esquerda toca a nota da barra', () => {
    expect(maosDosAcordes(['D/F#'], true)[0]!.esquerda).toBe(54);
  });
  it('a mão direita nunca passa de quatro notas nem de uma oitava e pouco, e fica acima da esquerda', () => {
    const acordes = ['C9', 'F7M(9)', 'G13', 'Bbm7(b5)', 'E7(#9)', 'Asus4', 'Caug', 'Bdim7', 'C5', 'Ab/C', 'C6(9)'];
    for (const perto of [true, false]) for (const { esquerda, direita } of maosDosAcordes(acordes, perto)) {
      expect(direita.length).toBeLessThanOrEqual(4);
      expect(direita[0]!).toBeGreaterThan(esquerda);
      expect(direita.at(-1)! - direita[0]!).toBeLessThan(14);
      expect([...direita].sort((a, b) => a - b)).toEqual(direita);
    }
  });
});

describe('toquesDoCompasso', () => {
  const [mao] = maosDosAcordes(['C'], true);
  it('segurar: as duas mãos no 1, até o fim', () => {
    expect(toquesDoCompasso(mao!, 'segurar', '4/4')).toEqual([{ tempo: 0, mao: 'E', notas: [48], dura: 4 }, { tempo: 0, mao: 'D', notas: [60, 64, 67], dura: 4 }]);
  });
  it('quebrado: a direita sobe e desce uma nota por vez', () => {
    const direita = toquesDoCompasso(mao!, 'quebrado', '4/4').filter((t) => t.mao === 'D');
    expect(direita.map((t) => t.notas[0])).toEqual([60, 64, 67, 64, 60, 64, 67, 64]);
    expect(toquesDoCompasso(mao!, 'quebrado', '6/8').filter((t) => t.mao === 'D')).toHaveLength(6);
  });
  it('todo jeito cabe em todo compasso, com a esquerda no 1', () => {
    for (const jeito of JEITOS_DO_TECLADO) for (const [compasso, tempos] of [['4/4', 4], ['3/4', 3], ['6/8', 2]] as const) {
      const toques = toquesDoCompasso(mao!, jeito, compasso);
      expect(toques.some((t) => t.mao === 'E' && t.tempo === 0)).toBe(true);
      for (const t of toques) expect(t.tempo + t.dura).toBeLessThanOrEqual(tempos + 0.001);
    }
  });
});

it('diz o que fica parado de um acorde para o outro', () => {
  const [c, f, g] = maosDosAcordes(['C', 'F', 'G'], true);
  expect(queFicam(c!, f!)).toEqual([60]);
  expect(queFicam(f!, g!)).toEqual([]);
});

it('a banda toca sem os acordes dela; as mãos só soam quando é o app que toca', () => {
  const [mao] = maosDosAcordes(['C'], true);
  const toques = toquesDoCompasso(mao!, 'segurar', '4/4');
  const agudas = (app: boolean) => sonsDasMaos('C', toques, 60, '4/4', app).filter((s) => 'nota' in s && s.nota >= 48).length;
  expect([agudas(true), agudas(false)]).toEqual([4, 0]);
});

describe('teclasDaVez', () => {
  const [mao] = maosDosAcordes(['C'], true);
  const em = (jeito: Parameters<typeof toquesDoCompasso>[1], passo: number) => teclasDaVez(toquesDoCompasso(mao!, jeito, '4/4'), '4/4', passo);
  const porTempo = medida('4/4').passosPorTempo;
  it('no vai e vem, a esquerda e depois a direita', () => {
    expect([0, 1, 2].map((t) => em('vai-e-vem', t * porTempo))).toEqual([[48], [60, 64, 67], [48]]);
  });
  it('as duas mãos juntas acendem juntas, e continuam até o próximo toque', () => {
    expect(em('segurar', 0)).toEqual([48, 60, 64, 67]);
    expect(em('segurar', 3 * porTempo)).toEqual([48, 60, 64, 67]);
  });
  it('uma nota por vez', () => {
    expect(em('quebrado', porTempo)).toEqual([67]);
  });
});

it('conta a troca inteira: a esquerda e cada dedo da direita', () => {
  const nome = (n: number) => ({ 0: 'Dó', 4: 'Mi', 5: 'Fá', 7: 'Sol', 9: 'Lá' })[n % 12] ?? '?';
  expect(dizerTroca({ esquerda: 48, direita: [60, 64, 67] }, { esquerda: 53, direita: [60, 65, 69] }, nome))
    .toBe('A esquerda vai de Dó para Fá. Na direita: o dedo 1 fica em Dó, o dedo 3 vai de Mi para Fá e o dedo 5 vai de Sol para Lá.');
  expect(dizerTroca({ esquerda: 48, direita: [60, 64, 67] }, { esquerda: 52, direita: [60, 64, 67] }, nome)).toBe('A esquerda vai de Dó para Mi. A direita não sai do lugar.');
  expect(dizerTroca({ esquerda: 48, direita: [60, 64, 67] }, { esquerda: 48, direita: [60, 64, 67] }, nome)).toBe('As duas mãos ficam onde estão.');
});
