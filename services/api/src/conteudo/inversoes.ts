import type { RodadaInversoes, SequenciaDeInversoes } from '@mgb/contratos';
import { type Acorde, simplificar, trechoSimples } from './treino.js';

/** Trocar de acorde no teclado sem pular: a cada troca, a posição do acorde que faz os dedos andarem menos. */

export interface MusicaParaInverter { titulo: string; acordes: string[] }

const TOTAL = 3;
const ACORDES = 4;
const COMUNS = [['C', 'F', 'G', 'C'], ['G', 'D', 'Em', 'C'], ['Am', 'F', 'C', 'G']];

const soma = (notas: number[]) => notas.reduce((s, n) => s + n, 0);
const andou = (de: number[], para: number[]) => soma(de.map((n, i) => Math.abs(n - para[i]!)));

const intervalos = ({ menor }: Acorde) => [0, menor ? 3 : 4, 7];

/** O acorde com as três notas juntas, em todas as ordens, em volta do Dó central. */
function posicoes(acorde: Acorde): number[][] {
  const base = intervalos(acorde).map((i) => acorde.raiz + i);
  const ordens = [base, [base[1]!, base[2]!, base[0]! + 12], [base[2]!, base[0]! + 12, base[1]! + 12]];
  return [36, 48, 60, 72].flatMap((oitava) => ordens.map((notas) => notas.map((n) => n + oitava)));
}

function caminho(acordes: Acorde[]): SequenciaDeInversoes['acordes'] {
  // Do Lá abaixo do Dó central ao Sol# acima: a mão começa no meio do teclado.
  const primeira = intervalos(acordes[0]!).map((i) => 57 + ((acordes[0]!.raiz - 57) % 12 + 12) % 12 + i);
  let mao = primeira;
  return acordes.map((acorde, i) => {
    if (i > 0) {
      const de = mao;
      // Quando duas andam o mesmo tanto, fica a mais perto de onde a mão começou.
      const longeDoComeco = (notas: number[]) => Math.abs(soma(notas) - soma(primeira));
      mao = posicoes(acorde).reduce((a, b) => ((andou(de, b) - andou(de, a) || longeDoComeco(b) - longeDoComeco(a)) < 0 ? b : a));
    }
    return { nome: acorde.nome, notas: mao };
  });
}

export function montarInversoes(musicas: MusicaParaInverter[]): RodadaInversoes {
  const dasMusicas = musicas.flatMap(({ titulo, acordes }) => {
    const trecho = trechoSimples(acordes, 'teclado');
    return trecho ? [{ musica: titulo, acordes: trecho }] : [];
  });
  const comuns = COMUNS.map((nomes) => ({ musica: null, acordes: nomes.map((n) => simplificar(n, 'teclado')!) }));
  return { sequencias: [...dasMusicas, ...comuns].slice(0, TOTAL).map((s) => ({ ...s, acordes: caminho(s.acordes.slice(0, ACORDES)) })) };
}
