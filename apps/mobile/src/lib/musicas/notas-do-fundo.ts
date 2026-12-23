import { lerTom, NOTAS } from '../tom';

/** Contas do fundo contínuo (pad), sem som e sem React, para poder testar. */

/** Só tônica e quinta, em várias alturas: sem a terça, combina com quase todo acorde do tom, maior ou menor. */
const INTERVALOS = [0, 7, 12, 19, 24];

/** Notas MIDI do fundo no tom. A tônica mais grave fica entre o fá 2 e o mi 3, para não sumir nem embolar com o baixo. */
export function notasDoFundo(tom: string | null): number[] | null {
  const lido = lerTom(tom ?? '');
  if (!lido) return null;
  const n = (NOTAS as readonly string[]).indexOf(lido.nota);
  return INTERVALOS.map((i) => (n >= 5 ? 36 : 48) + n + i);
}

/** G e Gm usam as mesmas notas: trocar de um para o outro não muda o som. */
export const mesmoFundo = (a: string | null, b: string | null): boolean => {
  const [x, y] = [notasDoFundo(a), notasDoFundo(b)];
  return !!x && !!y && x[0] === y[0];
};

export const VOLUMES = [0.15, 0.3, 0.5, 0.75, 1];
