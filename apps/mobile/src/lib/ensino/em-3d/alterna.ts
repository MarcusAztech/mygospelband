import { tr } from '@/lib/idioma';
/** A mão que toca o contrabaixo: indicador e médio se revezam. Sem desenho, para poder testar. */

export interface Alterna {
  jeito: 'alterna';
  /** Quem toca agora fica na corda que soa; o outro já espera na próxima. */
  cordas: { I: number; M: number };
  /** Nulo com o som parado. */
  vez: 'I' | 'M' | null;
}

/** `linha` tem as notas de cada acorde. Com o som parado, `olhando` é o acorde na tela. */
export function alternaNaLinha(linha: { corda: number }[][], agora: { acorde: number; nota: number; volta: number } | null, olhando = 0): Alterna | null {
  const todas = linha.flat();
  if (!todas.length) return null;
  const antes = linha.slice(0, agora?.acorde ?? olhando).flat().length + (agora?.nota ?? 0);
  const corda = (i: number) => todas[i % todas.length]!.corda;
  const medio = !!agora && (antes + agora.volta * todas.length) % 2 === 1;
  const cordas = medio ? { M: corda(antes), I: corda(antes + 1) } : { I: corda(antes), M: corda(antes + 1) };
  return { jeito: 'alterna', cordas, vez: agora && (medio ? 'M' : 'I') };
}

export const dizerAlterna = () => tr('Na mão que toca: indicador e médio se revezam, com o polegar apoiado.');
