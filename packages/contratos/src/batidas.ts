import { z } from 'zod';

export const PecaBateria = z.enum(['bumbo', 'caixa', 'chimbal', 'prato']);
export type PecaBateria = z.infer<typeof PecaBateria>;

/** Biblioteca de batidas (cordas) e levadas (bateria), para escolher pelo compasso e pelo andamento da música. */
export const InstrumentoBatida = z.enum(['bateria', 'violao', 'guitarra', 'baixo']);
export type InstrumentoBatida = z.infer<typeof InstrumentoBatida>;
export const CompassoBatida = z.enum(['4/4', '3/4', '6/8']);
export type CompassoBatida = z.infer<typeof CompassoBatida>;

export const Batida = z.object({
  id: z.string(),
  nome: z.string(),
  /** Quando ela ajuda a música. */
  quando: z.string(),
  instrumentos: z.array(InstrumentoBatida).min(1),
  compasso: CompassoBatida,
  /** Andamento em que ela funciona. No 6/8 o bpm conta a semínima pontuada: dois pulsos por compasso. */
  bpmDe: z.number().int(),
  bpmAte: z.number().int(),
  /** Tamanho do desenho antes de repetir, em tempos. */
  tempos: z.number().int().min(1),
  golpes: z.array(z.object({ tempo: z.number().min(0), sentido: z.enum(['baixo', 'cima']).optional(), peca: PecaBateria.optional() })).min(1),
});
export type Batida = z.infer<typeof Batida>;

export const VerBatidas = z.object({
  instrumento: InstrumentoBatida,
  compasso: CompassoBatida,
  /** Andamento para começar: o da música do culto nesse compasso ou um comum. */
  bpm: z.number().int(),
  itens: z.array(Batida),
  /** Músicas dos cultos recentes e próximos com andamento. 2/4 aparece como 4/4 e 12/8 como 6/8. */
  musicas: z.array(z.object({ titulo: z.string(), compasso: CompassoBatida, bpm: z.number().int() })),
});
export type VerBatidas = z.infer<typeof VerBatidas>;

/** O que a liderança combinou para uma música, por instrumento. Vale no treino de todos da igreja. */
export const BatidasCombinadas = z.object({
  itens: z.array(z.object({ instrumento: InstrumentoBatida, batida: z.object({ id: z.string(), nome: z.string() }) })),
});
export type BatidasCombinadas = z.infer<typeof BatidasCombinadas>;

/** `batidaId` nulo volta para a comum do compasso. */
export const CombinarBatida = z.object({ instrumento: InstrumentoBatida, batidaId: z.string().max(60).nullable() });
export type CombinarBatida = z.infer<typeof CombinarBatida>;

/** No lugar do id de uma batida, pede a comum do compasso mesmo quando a igreja combinou outra. */
export const BATIDA_COMUM = 'comum';

/** O compasso em que se procura a batida da música. Sem compasso no cadastro, 4/4; nulo quando não há batida para ele. */
export function compassoDaBatida(compasso: string | null): CompassoBatida | null {
  switch (compasso ?? '4/4') {
    case '4/4': case '2/4': return '4/4';
    case '3/4': return '3/4';
    case '6/8': case '12/8': return '6/8';
    default: return null;
  }
}
