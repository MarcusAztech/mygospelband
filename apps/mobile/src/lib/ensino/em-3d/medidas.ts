/** As medidas dos instrumentos desenhados, em polegadas como os de verdade. O braço vai da pestana (x = 0) à ponte. */

export type Instrumento3D = 'violao' | 'guitarra' | 'baixo';

const TAMANHOS: Record<Instrumento3D, { escala: number; casas: number; cordas: number; pestana: number; ponte: number }> = {
  violao: { escala: 25.5, casas: 19, cordas: 6, pestana: 0.92, ponte: 1.12 },
  guitarra: { escala: 25.5, casas: 22, cordas: 6, pestana: 0.86, ponte: 1.06 },
  baixo: { escala: 34, casas: 20, cordas: 4, pestana: 0.8, ponte: 1.2 },
};

export function medidasDe(instrumento: Instrumento3D) {
  const { escala, casas, cordas, pestana, ponte } = TAMANHOS[instrumento];
  const xDoTraste = (casa: number) => escala * (1 - 2 ** (-casa / 12));
  /** Onde o dedo aperta: perto do traste da frente, como se ensina. Aceita casa quebrada, com a mão andando. */
  const xDaCasa = (casa: number) => (casa <= 0 ? -0.3 : xDoTraste(casa - 1) + (xDoTraste(casa) - xDoTraste(casa - 1)) * 0.66);
  /** Meia distância entre a primeira e a última corda naquele ponto do braço. */
  const meiaLargura = (x: number) => pestana + (ponte - pestana) * (x / escala);
  const meio = (cordas - 1) / 2;
  /** A corda 1 fica do lado de lá (z negativo), como na tablatura: em cima. */
  const zDaCorda = (corda: number, x: number) => meiaLargura(x) * ((corda - 1) / meio - 1);
  /** Corda e casa de um ponto do braço, ou nulo fora dele. */
  const ondeTocou = (x: number, z: number): { corda: number; casa: number } | null => {
    if (x < -1 || x > xDoTraste(casas) || Math.abs(z) > meiaLargura(x) + 0.3) return null;
    const corda = Math.min(cordas, Math.max(1, Math.round((z / meiaLargura(x) + 1) * meio + 1)));
    let casa = 0;
    while (casa < casas && x > xDoTraste(casa)) casa++;
    return { corda, casa };
  };
  return { escala, casas, cordas, xDoTraste, xDaCasa, meiaLargura, zDaCorda, ondeTocou };
}
export type Medidas = ReturnType<typeof medidasDe>;
