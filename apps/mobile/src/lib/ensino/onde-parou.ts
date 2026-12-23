import type { Exercicio, Treino } from '@mgb/contratos';
import type { Avaliado } from './confianca';

const VALIDADE_MS = 24 * 3_600_000;

export interface Parada { etapa: number; notas: Avaliado[]; aparelho?: string }
/** `de`: a aula ou o treino em que a pessoa parou. */
type Guardada = Parada & { de: string };

export const paraGuardar = (parada: Guardada, agora: number) => JSON.stringify({ ...parada, em: agora });

/** Tudo o que muda os exercícios: se a liderança trocou o tom, as notas de antes não valem. */
export const nomeDoTreino = (cultoId: string, musicaId: string, t: Pick<Treino, 'instrumento' | 'tom' | 'bpm' | 'compasso' | 'batida'>) =>
  [cultoId, musicaId, t.instrumento, t.tom, t.bpm, t.compasso, t.batida?.id].join('|');

/** Nulo quando é de outro lugar, passou de um dia ou os exercícios mudaram desde então. */
export function ondeParou(guardado: string | null, de: string, exercicios: readonly Pick<Exercicio, 'tipo'>[], agora: number): Parada | null {
  try {
    const p = JSON.parse(guardado ?? 'null') as (Guardada & { em: number }) | null;
    if (p?.de !== de || !(agora - p.em < VALIDADE_MS)) return null;
    const { etapa, notas, aparelho } = p;
    if (etapa < 1 || etapa >= exercicios.length || notas.length !== etapa) return null;
    if (!notas.every((n, i) => typeof n.nota === 'number' && n.tipo === exercicios[i]!.tipo)) return null;
    return { etapa, notas, aparelho };
  } catch { return null; }
}
