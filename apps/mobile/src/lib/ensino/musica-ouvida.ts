import { lerAcorde } from '../musicas/acorde';
import type { AcordesDaParte } from './acordes-da-musica';
import type { LevadaOuvida } from './levada-ouvida';
import { escreverLevada, escreverPartes, MAIS_COMPASSOS, MAIS_PARTES, novaParte, type ParteDaBateria } from './bateria-na-musica';
import { limitarBpm } from './ferramentas';
import { type CompassoDaBanda, juntarNoCompasso } from './improviso';
import { MAXIMO_DE_ACORDES } from './sequencia';

/** O que o app ouviu numa gravação, pronto para tocar: a música inteira com a banda, ou parte por parte no instrumento. Sem tela. */

export interface MusicaOuvida {
  bpm: number;
  /** Tempos em cada compasso. */
  tempos: number;
  compassos: readonly { acordes: readonly { nome: string }[] }[];
  /** `compasso` é o primeiro da parte, contado do começo da música; `compassos`, quantos ela tem. */
  partes: readonly { nome: string; compasso: number; compassos: number }[];
}
/** Uma por parte da música, nula onde o app não achou. */
export type LevadasDasPartes = readonly ({ batida: Pick<LevadaOuvida['batida'], 'compasso' | 'golpes'> } | null)[];
interface Lida { nome: string; /** Qual parte da música. */ qual: number; /** Um texto por compasso; "G_D" divide o compasso. */ acordes: string[] }

const compassoDaOuvida = (tempos: number): CompassoDaBanda | null => (tempos === 4 ? '4/4' : tempos === 3 ? '3/4' : null);

const emPedacos = <T>(lista: T[], tamanho: number): T[][] => Array.from({ length: Math.ceil(lista.length / tamanho) }, (_, i) => lista.slice(i * tamanho, (i + 1) * tamanho));

/** Compasso sem acorde é o de antes que continua. */
function partesLidas({ tempos, compassos, partes }: MusicaOuvida): Lida[] {
  if (!compassoDaOuvida(tempos)) return [];
  return partes.flatMap(({ nome, compasso, compassos: quantos }, qual) => {
    const cada = compassos.slice(compasso, compasso + quantos).map((c) => juntarNoCompasso(c.acordes.map((a) => a.nome).filter(lerAcorde)));
    let antes = cada.find(Boolean);
    if (!antes) return [];
    return [{ nome, qual, acordes: cada.map((c) => (antes = c || antes!)) }];
  });
}

export const partesOuvidas = (musica: MusicaOuvida, levadas: LevadasDasPartes = []): ParteDaBateria[] => partesLidas(musica)
  .flatMap(({ nome, qual, acordes }) => {
    // A dividida em três é 6/8, e a banda toca a música toda num compasso só.
    const l = levadas[qual]?.batida;
    const levada = l && l.compasso !== '6/8' ? { levada: escreverLevada(l.golpes, musica.tempos) } : {};
    return emPedacos(acordes, MAIS_COMPASSOS).map((a) => ({ ...novaParte(nome, a.length), acordes: a, ...levada }));
  })
  .slice(0, MAIS_PARTES);

const andamento = ({ bpm, tempos }: MusicaOuvida) => ({ bpm: limitarBpm(Math.round(bpm)), compasso: compassoDaOuvida(tempos)! });

/** Para abrir a música em partes já montada. Nulo quando não há o que tocar. */
export function enderecoDaOuvida(musica: MusicaOuvida, levadas?: LevadasDasPartes) {
  const partes = partesOuvidas(musica, levadas);
  if (!partes.length) return null;
  const { bpm, compasso } = andamento(musica);
  return { partes: escreverPartes(partes), bpm: String(bpm), compasso };
}

/** A volta que se repete do começo ao fim da parte. */
function umaVolta(acordes: string[]): string[] {
  const tamanho = acordes.findIndex((_, n) => n > 0 && acordes.length % n === 0 && acordes.every((a, i) => a === acordes[i % n]));
  return tamanho > 0 ? acordes.slice(0, tamanho) : acordes;
}

/** Cada sequência diferente uma vez, para a ferramenta do instrumento. */
export function acordesOuvidos(musica: MusicaOuvida): AcordesDaParte[] {
  const juntas = new Map<string, { nomes: string[]; acordes: string[] }>();
  const vezes = new Map<string, number>();
  for (const { nome, acordes } of partesLidas(musica)) {
    const volta = umaVolta(acordes);
    const chave = volta.join(' ');
    const ja = juntas.get(chave);
    if (ja?.nomes.some((n) => n === nome || n.startsWith(`${nome} `))) continue;
    const vez = (vezes.get(nome) ?? 0) + 1;
    vezes.set(nome, vez);
    const comNumero = vez > 1 ? `${nome} ${vez}` : nome;
    if (ja) ja.nomes.push(comNumero);
    else juntas.set(chave, { nomes: [comNumero], acordes: volta });
  }
  return [...juntas.values()].flatMap(({ nomes, acordes }) => {
    const pedacos = emPedacos(acordes, MAXIMO_DE_ACORDES);
    if (pedacos.length === 1) return [{ partes: nomes, acordes }];
    return pedacos.map((a, i) => ({ partes: nomes.map((n) => `${n}, compassos ${i * MAXIMO_DE_ACORDES + 1} a ${i * MAXIMO_DE_ACORDES + a.length}`), acordes: a }));
  });
}
