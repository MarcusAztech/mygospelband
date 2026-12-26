import type { Clave, NotaEscrita } from '@mgb/contratos';

/* A nota do teclado escrita na pauta. Tecla preta sai como sustenido, como no resto das aulas. */

const DO_CENTRAL = 60;
/** Semitom dentro da oitava → degrau na pauta e acidente. */
const ESCRITA: [number, 0 | 1][] = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]];
/** Mais do que isto numa linha aperta as notas. */
const POR_LINHA = 8;

export function notaEscrita(midi: number): NotaEscrita {
  const [degrau, acidente] = ESCRITA[midi % 12]!;
  return { passo: (Math.floor(midi / 12) - 1) * 7 + degrau, acidente };
}

/** Clave de fá só quando tudo fica abaixo do Dó central. */
export const claveDe = (notas: number[]): Clave => (Math.max(...notas) < DO_CENTRAL ? 'fa' : 'sol');

export const linhasDaPauta = <T,>(notas: T[]): T[][] => Array.from({ length: Math.ceil(notas.length / POR_LINHA) }, (_, i) => notas.slice(i * POR_LINHA, (i + 1) * POR_LINHA));
