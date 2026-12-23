import type { TimbreDoSolo } from '@mgb/contratos';

/** Os ajustes do amplificador e dos pedais. Todos de 0 a 1. */
export interface Ajustes { distorcao: number; eco: number; sala: number; base: number }

export const TIMBRES: Record<TimbreDoSolo, { nome: string; ajustes: Omit<Ajustes, 'base'> }> = {
  limpo: { nome: 'Limpo', ajustes: { distorcao: 0, eco: 0.2, sala: 0.45 } },
  quente: { nome: 'Quente', ajustes: { distorcao: 0.35, eco: 0.3, sala: 0.35 } },
  rock: { nome: 'Rock', ajustes: { distorcao: 0.8, eco: 0.3, sala: 0.25 } },
};

/** O timbre que tem estes ajustes, ou nulo se a pessoa mexeu. */
export const timbreDe = (a: Ajustes) =>
  (Object.keys(TIMBRES) as TimbreDoSolo[]).find((t) => (['distorcao', 'eco', 'sala'] as const).every((k) => TIMBRES[t].ajustes[k] === a[k])) ?? null;

/** Quanto o som entra na válvula: cresce cada vez mais depressa, como o botão de ganho. */
export const ganhoDaDistorcao = (d: number) => 1 + 45 * d * d;

/** Mais ganho soa mais alto: compensa para o botão mudar o som, e não o volume. Medido nos três solos. */
export const volumeDepois = (d: number) => 0.73 / (1 + 6.8 * d);

/** A curva da válvula: aperta os picos sem cortar reto, e um lado aperta antes do outro. */
export function curvaDaValvula(pontos = 2048): Float32Array<ArrayBuffer> {
  const curva = new Float32Array(pontos);
  for (let i = 0; i < pontos; i++) {
    const x = (i / (pontos - 1)) * 2 - 1;
    curva[i] = x >= 0 ? Math.tanh(x * 2.2) : Math.tanh(x * 1.7) * 0.92;
  }
  return curva;
}
