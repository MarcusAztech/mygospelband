import { alternaNaLinha } from './alterna';
import type { Golpe } from './batida-na-mao';
import type { Instrumento3D } from './medidas';
import type { OutraMao } from './tipos';

/** A mão que toca um trecho de notas soltas, na ordem em que soam. Na guitarra a palheta desce e sobe, como a aula ensina. */
export function maoNotaPorNota(instrumento: Instrumento3D, caminho: { corda: number }[], vez: number | null): OutraMao | null {
  if (!caminho.length || instrumento === 'violao') return null;
  if (instrumento === 'baixo') return alternaNaLinha([caminho], vez === null ? null : { acorde: 0, nota: vez, volta: 0 });
  const golpe = (i: number): Golpe => {
    const { corda } = caminho[i]!;
    return { sentido: i % 2 ? 'cima' : 'baixo', cordas: [corda, corda] };
  };
  return { jeito: 'batida', vez: vez === null ? null : golpe(vez), proxima: golpe(((vez ?? -1) + 1) % caminho.length) };
}
