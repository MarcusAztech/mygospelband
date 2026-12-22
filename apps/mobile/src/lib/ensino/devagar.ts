import type { Exercicio } from '@mgb/contratos';
import type { ParteParaTreinar } from './batidas';
import { VELOCIDADES } from './trecho';

/** Abaixo disto os cliques ficam longe demais para seguir. No 6/8 e no 12/8 cada pulso tem três cliques. */
const MAIS_LENTO = 40;
const MAIS_LENTO_COMPOSTO = 30;

/** O mesmo exercício nas velocidades lentas de "Repetir uma parte". Vazio sem andamento, já lento, ou na música inteira. */
export function maisDevagar(ex: Exercicio): ParteParaTreinar[] {
  if (ex.tipo !== 'batida' && ex.tipo !== 'levada' && ex.tipo !== 'acompanhar' && ex.tipo !== 'ritmo') return [];
  const minimo = 'compasso' in ex && ex.compasso?.endsWith('/8') ? MAIS_LENTO_COMPOSTO : MAIS_LENTO;
  return VELOCIDADES.filter((v) => v < 100).map((v) => Math.round((ex.bpm * v) / 100)).filter((bpm) => bpm >= minimo)
    .map((bpm) => ({ rotulo: `${bpm} BPM`, ex: { ...ex, bpm } }));
}
