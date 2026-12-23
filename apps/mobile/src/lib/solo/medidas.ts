/** As medidas da guitarra desenhada, em polegadas como a de verdade. O braço vai da pestana (x = 0) à ponte. */

export const ESCALA = 25.5;
export const CASAS = 22;
export const xDoTraste = (casa: number) => ESCALA * (1 - 2 ** (-casa / 12));

/** Onde o dedo aperta: perto do traste da frente, como se ensina. Aceita casa quebrada, com a mão andando. */
export function xDaCasa(casa: number): number {
  if (casa <= 0) return -0.3;
  return xDoTraste(casa - 1) + (xDoTraste(casa) - xDoTraste(casa - 1)) * 0.66;
}

const MEIA_LARGURA = { pestana: 0.86, ponte: 1.06 };
/** Meia distância entre a primeira e a última corda naquele ponto do braço. */
export const meiaLargura = (x: number) => MEIA_LARGURA.pestana + (MEIA_LARGURA.ponte - MEIA_LARGURA.pestana) * (x / ESCALA);
/** A corda 1 fica do lado de lá (z negativo), como na tablatura: em cima. */
export const zDaCorda = (corda: number, x: number) => meiaLargura(x) * ((corda - 1) / 2.5 - 1);

/** Corda e casa de um ponto do braço, ou nulo fora dele. */
export function ondeTocou(x: number, z: number): { corda: number; casa: number } | null {
  if (x < -1 || x > xDoTraste(CASAS) || Math.abs(z) > meiaLargura(x) + 0.3) return null;
  const corda = Math.min(6, Math.max(1, Math.round((z / meiaLargura(x) + 1) * 2.5 + 1)));
  let casa = 0;
  while (casa < CASAS && x > xDoTraste(casa)) casa++;
  return { corda, casa };
}
