import type { Forma } from './acorde';

const CORDA = 11;
const CASA = 14;
const CASAS = 4;
const ESQUERDA = 14;
const TOPO = 14;

/** As peças do desenho, iguais na tela e no papel. Corda grossa à esquerda (à direita para `canhoto`), casas para baixo. */
export function pecasDoAcorde(forma: Forma, canhoto = false) {
  const presas = forma.filter((c): c is number => !!c);
  const maior = Math.max(0, ...presas);
  const primeira = maior <= CASAS ? 1 : Math.min(...presas);
  const x = (corda: number) => ESQUERDA + (canhoto ? 5 - corda : corda) * CORDA;
  const y = (linha: number) => TOPO + linha * CASA;
  return {
    largura: ESQUERDA + 5 * CORDA + 8,
    altura: y(CASAS) + 4,
    linhas: [...forma.map((_, i) => `M${x(i)} ${y(0)}V${y(CASAS)}`), ...Array.from({ length: CASAS + 1 }, (_, l) => `M${x(0)} ${y(l)}H${x(5)}`)],
    /** A pestana do braço, quando o desenho começa na primeira casa. */
    pestana: primeira === 1 ? `M${x(0)} ${y(0)}H${x(5)}` : null,
    abafadas: forma.flatMap((c, i) => (c === null ? [`M${x(i) - 3} ${TOPO - 10}l6 6m0 -6l-6 6`] : [])),
    soltas: forma.flatMap((c, i) => (c === 0 ? [{ x: x(i), y: TOPO - 7 }] : [])),
    dedos: forma.flatMap((c, i) => (c ? [{ x: x(i), y: y(c - primeira) + CASA / 2 }] : [])),
    casa: primeira > 1 ? { numero: primeira, x: ESQUERDA - 7, y: y(0) + CASA / 2 + 3 } : null,
  };
}

/** Desenho de acorde como nas revistas de cifra. Só números saem daqui, então vai direto para a página impressa. */
export function desenhoDoAcorde(forma: Forma): string {
  const p = pecasDoAcorde(forma);
  return `<svg viewBox="0 0 ${p.largura} ${p.altura}" stroke="#111" stroke-width="1" aria-hidden="true">${[
    ...[...p.linhas, ...p.abafadas].map((d) => `<path d="${d}"/>`),
    p.pestana ? `<path d="${p.pestana}" stroke-width="3"/>` : '',
    ...p.soltas.map((c) => `<circle cx="${c.x}" cy="${c.y}" r="3" fill="none"/>`),
    ...p.dedos.map((c) => `<circle cx="${c.x}" cy="${c.y}" r="4" fill="#111"/>`),
    p.casa ? `<text x="${p.casa.x}" y="${p.casa.y}" font-size="9" text-anchor="end" stroke="none" fill="#111">${p.casa.numero}</text>` : '',
  ].join('')}</svg>`;
}
