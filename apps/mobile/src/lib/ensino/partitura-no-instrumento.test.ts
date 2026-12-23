import type { CompassoEscrito, Figura, Partitura } from '@mgb/escuta';
import { describe, expect, it } from 'vitest';
import { momentosDe, paraTocar } from './aula-no-instrumento';
import { dizerTrecho, notasTocadas, partesParaIr, quadroDoTrecho, trechosDaPartitura } from './partitura-no-instrumento';

type Lugar = { corda: number; casa: number };
const fig = (em: number, dura: number, notas: (number | [midi: number, liga: boolean] | [midi: number, liga: boolean, braco: Lugar])[]): Figura =>
  ({ em, dura, tercina: false, notas: notas.map((n) => { const [midi, liga, braco] = typeof n === 'number' ? [n, false] as const : n; return { midi, liga, letra: 0, altera: 0, oitava: 4, ...(braco && { braco }) }; }) });
/** 120 BPM: cada compasso dura dois segundos. */
const compasso = (i: number, pautas: Figura[][], parte: string | null = null): CompassoEscrito => ({ em: 1 + i * 2, ate: 3 + i * 2, tempos: 4, parte, acordes: [], pautas });
const partitura = (compassos: CompassoEscrito[]): Partitura => ({ tom: 'C', armadura: 0, tempos: 4, bpm: 120, claves: compassos[0]!.pautas.map(() => 'sol'), compassos });

const piano = partitura([
  compasso(0, [[fig(0, 24, [60, 64]), fig(24, 24, [[67, true]])], [fig(0, 48, [36])]], 'Verso'),
  compasso(1, [[fig(0, 24, [67]), fig(24, 24, [])], [fig(0, 24, [43]), fig(24, 24, [36])]]),
  compasso(2, [[fig(0, 48, [72])], [fig(0, 48, [48])]]),
  compasso(3, [[fig(0, 48, [71])], [fig(0, 48, [43])]], 'Refrão'),
]);

describe('os pedaços da partitura', () => {
  it('de dois em dois compassos, sem misturar duas partes', () => {
    expect(trechosDaPartitura(piano)).toEqual([{ de: 0, ate: 2, parte: 'Verso' }, { de: 2, ate: 3, parte: 'Verso' }, { de: 3, ate: 4, parte: 'Refrão' }]);
    expect(trechosDaPartitura(piano).map((t) => dizerTrecho(t, 4))).toEqual(['Compassos 1 e 2 de 4', 'Compasso 3 de 4', 'Compasso 4 de 4']);
  });
});

describe('ir direto a uma parte', () => {
  it('diz a hora só quando o nome se repete', () => {
    const c = (i: number, parte: string | null) => compasso(i, [[fig(0, 48, [60])]], parte);
    const p = partitura([c(0, 'Verso'), c(1, null), c(2, null), c(3, 'Refrão'), c(4, 'Verso')]);
    expect(partesParaIr(p, trechosDaPartitura(p))).toEqual([{ valor: '0', rotulo: 'Verso, 0:01' }, { valor: '2', rotulo: 'Refrão' }, { valor: '3', rotulo: 'Verso, 0:09' }]);
  });
});

describe('as notas que a mão toca', () => {
  it('a ligada soa mais tempo e não se toca de novo', () => {
    expect(notasTocadas(piano).filter((n) => n.nota === 67)).toEqual([{ nota: 67, em: 2, dura: 2, pauta: 0, braco: undefined }]);
  });
});

describe('um pedaço no teclado', () => {
  const quadro = (mao: 'duas' | 'direita' | 'esquerda', de = 0, ate = 2) => quadroDoTrecho(piano, { de, ate }, 'teclado', mao)!;
  it('mostra as teclas das duas mãos ou de uma só', () => {
    expect(quadro('duas').desenho).toEqual({ tipo: 'teclas', notas: [36, 43, 60, 64, 67] });
    expect(quadro('direita').desenho).toEqual({ tipo: 'teclas', notas: [60, 64, 67] });
    expect(quadro('esquerda').desenho).toEqual({ tipo: 'teclas', notas: [36, 43] });
  });
  it('acende tudo o que está soando, e não só a última nota', () => {
    expect(momentosDe(quadro('duas'))).toEqual([{ em: 0, notas: [36, 60, 64] }, { em: 1, notas: [36, 67] }, { em: 2, notas: [43, 67] }, { em: 3, notas: [36] }]);
  });
  it('repete no tempo dos compassos, com a pausa do fim', () => {
    const { momentos } = paraTocar(quadro('direita'), false, 2);
    expect(momentos.map((m) => m.em)).toEqual([0, 1, 4, 5]);
  });
  it('a nota que vem de antes não aparece no pedaço seguinte', () => {
    expect(quadro('direita', 1, 2)).toBeNull();
  });
});

describe('um pedaço no braço', () => {
  const lugar = (corda: number, casa: number): Lugar => ({ corda, casa });
  const violao = partitura([compasso(0, [[fig(0, 24, [[48, false, lugar(5, 3)], [60, false, lugar(2, 1)], 90]), fig(24, 24, [[64, false, lugar(1, 0)]])]])]);
  it('usa as casas da tablatura e larga a nota que não cabe na mão', () => {
    const q = quadroDoTrecho(violao, { de: 0, ate: 1 }, 'violao', 'duas')!;
    expect(q.desenho).toEqual({ tipo: 'braco', afinacao: [40, 45, 50, 55, 59, 64], posicoes: [lugar(5, 3), lugar(2, 1), lugar(1, 0)] });
    expect(q.sons).toHaveLength(3);
    expect(momentosDe(q)).toEqual([{ em: 0, posicoes: [lugar(5, 3), lugar(2, 1)] }, { em: 1, posicoes: [lugar(1, 0)] }]);
    // Duas notas juntas: a mão que toca uma por vez mostraria errado.
    expect(q.onde).toBeUndefined();
  });
  it('uma nota por vez leva a mão que toca', () => {
    const baixo = partitura([compasso(0, [[fig(0, 24, [[33, false, lugar(3, 0)]]), fig(24, 24, [[36, false, lugar(3, 3)]])]])]);
    const q = quadroDoTrecho(baixo, { de: 0, ate: 1 }, 'baixo', 'duas')!;
    expect(q.onde).toEqual([lugar(3, 0), lugar(3, 3)]);
    expect(momentosDe(q)).toEqual([{ em: 0, posicoes: [lugar(3, 0)], vez: 0 }, { em: 1, posicoes: [lugar(3, 3)], vez: 1 }]);
  });
});
