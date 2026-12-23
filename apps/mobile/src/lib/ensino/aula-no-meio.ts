import type { Exercicio } from '@mgb/contratos';
import type { Avaliado } from './confianca';

const VALIDADE_MS = 24 * 3_600_000;

export interface Parada { etapa: number; notas: Avaliado[]; aparelho?: string }

export const paraGuardar = (parada: Parada & { aulaId: string }, agora: number) => JSON.stringify({ ...parada, em: agora });

/** Nulo quando é de outra aula, passou de um dia ou a aula mudou desde então. */
export function ondeParou(guardado: string | null, aulaId: string, exercicios: readonly Pick<Exercicio, 'tipo'>[], agora: number): Parada | null {
  try {
    const p = JSON.parse(guardado ?? 'null') as (Parada & { aulaId: string; em: number }) | null;
    if (p?.aulaId !== aulaId || !(agora - p.em < VALIDADE_MS)) return null;
    const { etapa, notas, aparelho } = p;
    if (etapa < 1 || etapa >= exercicios.length || notas.length !== etapa) return null;
    if (!notas.every((n, i) => typeof n.nota === 'number' && n.tipo === exercicios[i]!.tipo)) return null;
    return { etapa, notas, aparelho };
  } catch { return null; }
}
