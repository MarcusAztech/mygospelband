import { acordesDoCompasso, juntarNoCompasso } from './improviso';
import { lerSequencia, MAXIMO_DE_ACORDES } from './sequencia';

/** Os acordes escritos compasso a compasso, sem tela. */

const MAIS_NO_COMPASSO = 4;

/** Sem barra, cada acorde vale um compasso. Com barra, os que estão entre duas dividem o mesmo. O % sozinho repete o compasso de antes. */
export function lerCompassos(texto: string, maximo = MAXIMO_DE_ACORDES): { compassos: string[]; naoEntendi: string[] } {
  if (!texto.includes('|')) {
    const { acordes, naoEntendi } = lerSequencia(texto, maximo);
    return { compassos: acordes, naoEntendi };
  }
  const compassos: string[] = [];
  const naoEntendi: string[] = [];
  for (const pedaco of texto.split('|').map((p) => p.trim()).filter(Boolean)) {
    if (pedaco === '%' && compassos.length) { compassos.push(compassos.at(-1)!); continue; }
    const lido = lerSequencia(pedaco, MAIS_NO_COMPASSO);
    naoEntendi.push(...lido.naoEntendi);
    if (lido.acordes.length) compassos.push(juntarNoCompasso(lido.acordes));
  }
  return { compassos: compassos.slice(0, maximo), naoEntendi };
}

export const temDividido = (compassos: string[]) => compassos.some((c) => acordesDoCompasso(c).length > 1);

/** Um compasso para mostrar: "G D". */
export const nomeDoCompasso = (compasso: string) => acordesDoCompasso(compasso).join(' ');

/** Do jeito que `lerCompassos` lê de volta. */
export function escreverCompassos(compassos: string[]): string {
  if (!temDividido(compassos)) return compassos.join(' ');
  return compassos.map(nomeDoCompasso).join(' | ') + (compassos.length === 1 ? ' |' : '');
}
