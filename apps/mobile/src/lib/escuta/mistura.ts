/** O cabeçalho das faixas que a escuta grava (packages/escuta/src/wav.ts): um canal, 16 bits. */
export const CABECA = 44;

/** Várias faixas da mesma música numa só, do mesmo tamanho e no mesmo formato. Somar antes evita vários tocadores fora de tempo. */
export function somar(faixas: ArrayBuffer[]): ArrayBuffer {
  const saida = faixas[0]!.slice(0);
  // Só prende nos limites a cada soma: com quatro instrumentos o erro não se ouve.
  const soma = new Int16Array(saida, CABECA);
  for (const f of faixas.slice(1)) {
    const outra = new Int16Array(f, CABECA);
    for (let i = 0; i < soma.length; i += 1) soma[i] = Math.max(-32768, Math.min(32767, soma[i]! + (outra[i] ?? 0)));
  }
  return saida;
}
