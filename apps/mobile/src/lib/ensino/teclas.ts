const PRETAS = new Set([1, 3, 6, 8, 10]);
const classe = (n: number) => ((n % 12) + 12) % 12;
export const ehPreta = (n: number) => PRETAS.has(classe(n));

/** Tecla branca mais fina que isto (em px) não se acerta com o dedo. */
const BRANCA_MINIMA = 30;

export interface Fileira { de: number; ate: number }

/**
 * Teclas que cabem o exercício numa tela com `largura` px: de um Dó até, no mínimo, uma oitava acima.
 * Se as teclas ficariam finas demais, uma fileira por oitava usada, com a mais aguda em cima.
 */
export function fileirasDe(notas: number[], largura: number): Fileira[] {
  const min = Math.min(...notas), max = Math.max(...notas);
  const de = min - classe(min);
  let ate = Math.max(max + 2, de + 12);
  while (ehPreta(ate)) ate++;
  let brancas = 0;
  for (let n = de; n <= ate; n++) if (!ehPreta(n)) brancas++;
  if (largura / brancas >= BRANCA_MINIMA) return [{ de, ate }];
  const does = [...new Set(notas.map((n) => n - classe(n)))].sort((a, b) => b - a);
  return does.map((c) => ({ de: c, ate: c + 11 }));
}
