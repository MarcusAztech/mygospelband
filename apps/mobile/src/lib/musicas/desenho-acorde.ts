import type { Forma } from './acorde';

const CORDA = 11;
const CASA = 14;
const CASAS = 4;
const ESQUERDA = 14;
const TOPO = 14;

/** Desenho de acorde como nas revistas de cifra: corda grossa à esquerda, casas para baixo. Só números saem daqui, então vai direto para a página impressa. */
export function desenhoDoAcorde(forma: Forma): string {
  const presas = forma.filter((c): c is number => !!c);
  const maior = Math.max(0, ...presas);
  const primeira = maior <= CASAS ? 1 : Math.min(...presas);
  const x = (corda: number) => ESQUERDA + corda * CORDA;
  const y = (linha: number) => TOPO + linha * CASA;
  const cordas = forma.map((_, i) => `<path d="M${x(i)} ${y(0)}V${y(CASAS)}"/>`).join('');
  const casas = Array.from({ length: CASAS + 1 }, (_, l) => `<path d="M${x(0)} ${y(l)}H${x(5)}"${l === 0 && primeira === 1 ? ' stroke-width="3"' : ''}/>`).join('');
  const marcas = forma.map((c, i) => {
    if (c === null) return `<path d="M${x(i) - 3} ${TOPO - 10}l6 6m0 -6l-6 6"/>`;
    if (c === 0) return `<circle cx="${x(i)}" cy="${TOPO - 7}" r="3" fill="none"/>`;
    return `<circle cx="${x(i)}" cy="${y(c - primeira) + CASA / 2}" r="4" fill="#111"/>`;
  }).join('');
  const numero = primeira > 1 ? `<text x="${ESQUERDA - 7}" y="${y(0) + CASA / 2 + 3}" font-size="9" text-anchor="end" stroke="none" fill="#111">${primeira}</text>` : '';
  return `<svg viewBox="0 0 ${x(5) + 8} ${y(CASAS) + 4}" stroke="#111" stroke-width="1" aria-hidden="true">${cordas}${casas}${marcas}${numero}</svg>`;
}
