import { transporAcorde } from '@mgb/contratos';
import { lerAcorde } from '../musicas/acorde';
import { moverTom } from '../musicas/ajustar-lista';
import { sugerirCapo } from '../musicas/capo';
import { lerTom } from '../tom';
import { caminhosDoTom, levarAoTom } from './improviso';

/** Onde a última sequência fica guardada neste aparelho. */
export const CHAVE_DA_SEQUENCIA = 'mgb.minha-sequencia';

/** Dois sistemas de cifra: mais que isso já é a música inteira, que tem o treino dela. */
export const MAXIMO_DE_ACORDES = 16;

/** Espaço, traço, barra de compasso, ponto e vírgula, e a vírgula que não está dentro de C7(9,13). */
const ENTRE_ACORDES = /[\s|;–—-]+|,(?![^(]*\))/;
const comMaiuscula = (acorde: string) => acorde.replace(/^[a-g]|\/[a-g]/g, (c) => c.toUpperCase());

/** A sequência que a pessoa escreveu, como numa cifra. O % repete o acorde de antes. */
export function lerSequencia(texto: string, maximo = MAXIMO_DE_ACORDES): { acordes: string[]; naoEntendi: string[] } {
  const acordes: string[] = [];
  const naoEntendi: string[] = [];
  for (const pedaco of texto.split(ENTRE_ACORDES).filter(Boolean)) {
    const acorde = pedaco === '%' ? acordes.at(-1) : comMaiuscula(pedaco);
    if (acorde && lerAcorde(acorde)) acordes.push(acorde);
    else naoEntendi.push(pedaco);
  }
  return { acordes: acordes.slice(0, maximo), naoEntendi };
}

function comoTom(acorde: string): string {
  const [, raiz, menor] = /^([A-G][#b]?)(m(?!aj))?/.exec(acorde)!;
  return raiz! + (menor ?? '');
}

/** Sobe ou desce tudo, sem mexer nos separadores nem no que não é acorde. O primeiro acorde diz se a escrita vai com # ou com b. */
export function mudarTomDaSequencia(texto: string, semitons: number): string {
  const primeiro = lerSequencia(texto).acordes[0];
  if (!primeiro) return texto;
  const chegada = moverTom(comoTom(primeiro), semitons);
  // Com os separadores num grupo, o split os devolve nas posições ímpares.
  return texto.split(new RegExp(`(${ENTRE_ACORDES.source})`)).map((pedaco, i) => {
    const acorde = comMaiuscula(pedaco);
    return i % 2 === 0 && lerAcorde(acorde) ? transporAcorde(acorde, semitons, chegada) : pedaco;
  }).join('');
}

export interface CapoDaSequencia { casa: number; /** Os acordes que a mão faz, na ordem da sequência. */ formas: string[]; semPestana: boolean }

/** A casa que poupa pestanas no violão, com a mesma regra das músicas. Nula quando já está fácil ou quando nenhuma ajuda. */
export function capoDaSequencia(acordes: string[]): CapoDaSequencia | null {
  if (!acordes.length) return null;
  const tom = moverTom(comoTom(acordes[0]!), 0);
  const capo = sugerirCapo(acordes.map((a) => `[${a}]`).join(' '), tom, tom);
  return capo && { casa: capo.casa, formas: acordes.map((a) => transporAcorde(a, -capo.casa, capo.tom)), semPestana: capo.semPestana };
}

/** Além dos caminhos do improviso: a que volta pelo quarto grau, a que prepara com o segundo e a que desce. */
const MAIS = {
  emDo: [['C', 'Am', 'F', 'G'], ['Dm', 'G', 'C'], ['F', 'G', 'Am', 'C'], ['C', 'Em', 'F', 'G']],
  emLaMenor: [['Am', 'Dm', 'F', 'G'], ['F', 'G', 'Am'], ['Am', 'C', 'G', 'F']],
};

/** Sequências comuns, já escritas no tom, para quem não sabe por onde começar. */
export function sequenciasProntas(tom: string): string[][] {
  return lerTom(tom) ? [...caminhosDoTom(tom), ...levarAoTom(tom, MAIS)] : [];
}
