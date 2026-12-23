import type { NotaDoSolo } from '@mgb/contratos';

/** Para onde a mão leva a altura da corda. O som e o desenho usam a mesma conta, então o bend que se vê é o que se ouve. */

const suave = (x: number) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };

const DESLIZE_S = 0.09;
const LIGADO_S = 0.004;
const BEND_S = 0.2;
const VIBRATO = { espera: 0.22, entra: 0.25, hz: 5.4, semitons: 0.28 };

/**
 * Quantos semitons a corda está acima da casa apertada, `s` segundos depois do ataque.
 * `veioDe` é a casa anterior na mesma corda, quando a mão chegou nela sem palhetar.
 */
export function desvioDaCorda(nota: Pick<NotaDoSolo, 'casa' | 'tecnica' | 'sobe' | 'vibrato'>, s: number, segundos: number, veioDe: number | null): number {
  let desvio = 0;
  if (veioDe !== null && nota.tecnica !== 'palheta') {
    const passagem = nota.tecnica === 'deslize' ? Math.min(DESLIZE_S, segundos * 0.4) : LIGADO_S;
    desvio += (veioDe - nota.casa) * (1 - suave(s / passagem));
  }
  const subida = Math.min(BEND_S, segundos * 0.4);
  if (nota.sobe) desvio += nota.sobe * suave(s / subida);
  if (nota.vibrato) {
    const desde = s - Math.max(VIBRATO.espera, nota.sobe ? subida : 0);
    // Vibrato de guitarra só estica a corda: a altura nunca fica abaixo da nota.
    if (desde > 0) desvio += VIBRATO.semitons * suave(desde / VIBRATO.entra) * (1 - Math.cos(2 * Math.PI * VIBRATO.hz * desde)) / 2;
  }
  return desvio;
}

/** A casa de onde a mão veio na mesma corda: só vale se a nota de antes é a vizinha imediata. */
export function casaDeOrigem(notas: NotaDoSolo[], i: number): number | null {
  const nota = notas[i]!, antes = notas[i - 1];
  if (!antes || antes.corda !== nota.corda || nota.tecnica === 'palheta' || nota.tecnica === 'harmonico') return null;
  return nota.em - (antes.em + antes.dura) < 0.01 ? antes.casa : null;
}
