import { notasDe, type Modelos } from './analisar.js';
import { acharBateria } from './bateria.js';
import { pelaMetade } from './cqt.js';
import { lerNotas, linhaDaVoz, linhaDeCima, linhaDoBaixo, type Nota } from './notas.js';
import { notaDaPeca } from './partitura.js';
import { notasDoPiano, type ModeloDePiano } from './piano.js';
import { emMono } from './wav.js';

/** O que toca na gravação (ou na faixa separada) que vai virar partitura. */
export const OUVIR_COMO = ['piano', 'violao', 'voz', 'solo', 'baixo', 'bateria'] as const;
export type OuvirComo = (typeof OUVIR_COMO)[number];
export type NotaOuvida = Pick<Nota, 'nota' | 'em' | 'dura'>;

/** Da mais grave à mais aguda de cada um. O violão vai até onde a mão alcança. */
const ALCANCE = { violao: [40, 81], voz: [43, 84], solo: [52, 98], baixo: [26, 62] } as const;

/**
 * As notas de um instrumento sozinho. `canais` em 44.100 Hz. O modelo de piano também ouve o violão muito melhor que o geral:
 * nas amostras do teste, de cada 100 notas que o geral dava no dedilhado, metade não existia.
 */
export async function transcrever(canais: Float32Array[], como: OuvirComo, modelos: { notas: Pick<Modelos, 'notas'> | null; piano: ModeloDePiano | null }, andou: (feito: number) => void = () => undefined): Promise<NotaOuvida[]> {
  if (como === 'bateria') return acharBateria(pelaMetade(emMono(canais))).map((t) => ({ nota: notaDaPeca(t), em: t.em, dura: 0.1 }));
  if (como === 'piano' || como === 'violao') {
    const notas = await notasDoPiano(canais, modelos.piano!, andou);
    return como === 'piano' ? notas : notas.filter((n) => n.nota >= ALCANCE.violao[0] && n.nota <= ALCANCE.violao[1]);
  }
  const som = pelaMetade(emMono(canais));
  const { soando, comecando } = await notasDe(som, modelos.notas!, andou);
  const [de, ate] = ALCANCE[como];
  const notas = lerNotas(soando, comecando, { de, ate });
  return como === 'voz' ? linhaDaVoz(notas, som) : como === 'baixo' ? linhaDoBaixo(notas) : linhaDeCima(notas);
}
