import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Leitura de ritmo. As durações contam semicolcheias: semínima 4, colcheia 2, mínima 8, semínima pontuada 6. */
export const FiguraRitmo = z.object({
  dura: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(6), z.literal(8), z.literal(12)]),
  pausa: z.boolean(),
});
export type FiguraRitmo = z.infer<typeof FiguraRitmo>;

export const CompassoRitmo = z.enum(['3/4', '4/4', '6/8']);
export type CompassoRitmo = z.infer<typeof CompassoRitmo>;

/** Quantas semicolcheias cabem num compasso e em cada tempo contado pelo metrônomo. */
export const MEDIDA_RITMO: Record<CompassoRitmo, { compasso: number; tempo: number }> = {
  '3/4': { compasso: 12, tempo: 4 }, '4/4': { compasso: 16, tempo: 4 }, '6/8': { compasso: 12, tempo: 6 },
};

/** Onde cada nota começa, em semicolcheias contadas do começo. Pausa não entra. */
export function inicios(figuras: FiguraRitmo[]): number[] {
  let em = 0;
  return figuras.flatMap((f) => { const aqui = em; em += f.dura; return f.pausa ? [] : [aqui]; });
}

const CompassoEscrito = z.array(FiguraRitmo).min(1).max(16);
const Comum = { id: z.string(), compasso: CompassoRitmo, bpm: z.number().int().min(40).max(140) };
export const ExercicioRitmo = z.discriminatedUnion('tipo', [
  /** Ler e tocar no tempo. */
  z.object({ ...Comum, tipo: z.literal('tocar'), compassos: z.array(CompassoEscrito).length(2) }),
  /** Ouvir e achar qual dos ritmos escritos tocou. */
  z.object({ ...Comum, tipo: z.literal('ouvir'), opcoes: z.array(CompassoEscrito).length(3), certa: z.number().int().min(0).max(2) }),
]);
export type ExercicioRitmo = z.infer<typeof ExercicioRitmo>;

export const RodadaRitmo = z.object({ nivel: NivelOuvido, exercicios: z.array(ExercicioRitmo) });
export type RodadaRitmo = z.infer<typeof RodadaRitmo>;

/** Um ritmo para ouvir e repetir no compasso seguinte. Só aparece escrito depois da resposta. */
export const RitmoParaRepetir = z.object({ ...Comum, compassos: z.array(CompassoEscrito).min(1).max(2) });
export type RitmoParaRepetir = z.infer<typeof RitmoParaRepetir>;

export const RodadaEco = z.object({ nivel: NivelOuvido, ritmos: z.array(RitmoParaRepetir) });
export type RodadaEco = z.infer<typeof RodadaEco>;
