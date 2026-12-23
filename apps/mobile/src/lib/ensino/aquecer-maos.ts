/** Aquecer as mãos: um minuto de cada exercício, um atrás do outro, sem mexer no aparelho. */

export const voltasEmUmMinuto = (tempos: number, bpm: number) => Math.max(1, Math.round(bpm / tempos));

/** O exercício que deve estar tocando; nulo quando o aquecimento acabou. `volta` conta a partir de zero. */
export function seguinteDoAquecimento(ids: string[], id: string, volta: number, voltas: number): string | null {
  return volta < voltas ? id : ids[ids.indexOf(id) + 1] ?? null;
}
