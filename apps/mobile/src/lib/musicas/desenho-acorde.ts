import { tr } from '@/lib/idioma';
import { dedosDaForma } from '../ensino/em-3d/pose';
import type { Forma } from './acorde';

const CORDA = 12;
const CASA = 14;
const CASAS = 4;
const ESQUERDA = 14;
const TOPO = 14;
/** A bolinha do dedo, com lugar para o número dentro. */
export const RAIO_DO_DEDO = 5.5;
export const LETRA_DO_DEDO = 8;

/** As peças do desenho, iguais na tela e no papel. Corda grossa à esquerda (à direita para `canhoto`), casas para baixo. */
export function pecasDoAcorde(forma: Forma, canhoto = false) {
  const presas = forma.filter((c): c is number => !!c);
  const maior = Math.max(0, ...presas);
  const primeira = maior <= CASAS ? 1 : Math.min(...presas);
  const x = (corda: number) => ESQUERDA + (canhoto ? 5 - corda : corda) * CORDA;
  const y = (linha: number) => TOPO + linha * CASA;
  const naCorda = (corda: number, casa: number) => ({ x: x(forma.length - corda), y: y(casa - primeira) + CASA / 2 });
  // Sem dedos que bastem, ficam os lugares, sem número.
  const dedos = dedosDaForma(forma) ?? forma.flatMap((casa, i) => (casa ? [{ corda: forma.length - i, casa, dedo: null, ate: undefined }] : []));
  const deitado = dedos.find((d) => d.ate);
  return {
    largura: ESQUERDA + 5 * CORDA + 6,
    altura: y(CASAS) + 4,
    linhas: [...forma.map((_, i) => `M${x(i)} ${y(0)}V${y(CASAS)}`), ...Array.from({ length: CASAS + 1 }, (_, l) => `M${x(0)} ${y(l)}H${x(5)}`)],
    /** A pestana do braço, quando o desenho começa na primeira casa. */
    pestana: primeira === 1 ? `M${x(0)} ${y(0)}H${x(5)}` : null,
    abafadas: forma.flatMap((c, i) => (c === null ? [`M${x(i) - 3} ${TOPO - 10}l6 6m0 -6l-6 6`] : [])),
    soltas: forma.flatMap((c, i) => (c === 0 ? [{ x: x(i), y: TOPO - 7 }] : [])),
    /** Um dedo só em várias cordas. */
    barra: deitado ? `M${naCorda(deitado.corda, deitado.casa).x} ${naCorda(deitado.corda, deitado.casa).y}H${naCorda(deitado.ate!, deitado.casa).x}` : null,
    /** 1 é o indicador e 4 é o mindinho. */
    dedos: [...dedos].sort((a, b) => b.corda - a.corda).map(({ corda, casa, dedo }) => ({ ...naCorda(corda, casa), dedo })),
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
    p.barra ? `<path d="${p.barra}" stroke-width="${2 * RAIO_DO_DEDO}" stroke-linecap="round"/>` : '',
    ...p.dedos.map((c) => `<circle cx="${c.x}" cy="${c.y}" r="${RAIO_DO_DEDO}" fill="#111" stroke="none"/>${c.dedo ? `<text x="${c.x}" y="${c.y + LETRA_DO_DEDO * 0.36}" font-size="${LETRA_DO_DEDO}" text-anchor="middle" stroke="none" fill="#fff">${c.dedo}</text>` : ''}`),
    p.casa ? `<text x="${p.casa.x}" y="${p.casa.y}" font-size="9" text-anchor="end" stroke="none" fill="#111">${p.casa.numero}</text>` : '',
  ].join('')}</svg>`;
}

export const O_QUE_E_O_NUMERO = tr('O número é o dedo: 1 é o indicador e 4 é o mindinho.');

/** Que dedo vai em cada corda, da mais grossa para a mais fina. Nulo quando não há dedo a dizer. */
export function dizerDedos(forma: Forma): string | null {
  const dedos = dedosDaForma(forma);
  if (!dedos?.length) return null;
  return tr('Dedos: {0}.', [...dedos].sort((a, b) => b.corda - a.corda).map((d) => (d.ate ? tr('{0} deitado da corda {1} à {2}', d.dedo, d.corda, d.ate) : tr('{0} na corda {1}', d.dedo, d.corda))).join(', '));
}
