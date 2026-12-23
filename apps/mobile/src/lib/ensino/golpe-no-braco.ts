import type { Forma } from '../musicas/acorde';
import { medida } from './compasso';
import type { CompassoDaBanda } from './improviso';

/** O golpe que soa neste passo do compasso: qual deles é e, quando é uma nota só, em que lugar da forma. `notas` vai da corda mais grossa para a mais fina, como soa. */
export function golpeNoBraco(forma: Forma, notas: number[], toques: { tempo: number; notas: number[] }[], compasso: CompassoDaBanda, passo: number): { qual: number; soando: { corda: number; casa: number } | null } | null {
  const qual = toques.findLastIndex((t) => Math.round(t.tempo * medida(compasso).passosPorTempo) <= passo);
  if (qual < 0) return null;
  const [nota, ...outras] = toques[qual]!.notas;
  if (outras.length) return { qual, soando: null };
  const lugares = forma.flatMap((casa, i) => (casa === null ? [] : [{ corda: forma.length - i, casa }]));
  // A mesma nota pode estar em duas cordas: o polegar fica na grossa e os outros dedos nas finas.
  return { qual, soando: lugares[nota === notas[0] ? 0 : notas.lastIndexOf(nota!)] ?? null };
}
