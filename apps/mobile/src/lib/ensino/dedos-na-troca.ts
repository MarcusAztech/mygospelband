import { tr } from '@/lib/idioma';
import { AFINACAO_VIOLAO, type Forma } from '../musicas/acorde';
import { noBraco, type Quadro } from './aula-no-instrumento';
import { notaDaCorda } from './avaliacao';
import { type DedoNoBraco, dedosDaForma } from './em-3d/pose';

const NOMES = ['indicador', tr('médio'), 'anelar', 'mindinho'];
const oDedo = (d: DedoNoBraco) => `O ${NOMES[d.dedo - 1]}`;

function comoChega(antes: DedoNoBraco | undefined, d: DedoNoBraco): string {
  if (d.ate) return tr('{0} deita na casa {1}, da corda {2} à {3}.', oDedo(d), d.casa, d.corda, d.ate);
  if (!antes) return tr('{0} entra na corda {1}, casa {2}.', oDedo(d), d.corda, d.casa);
  if (desliza(antes, d)) return tr('{0} desliza na corda {1} até a casa {2}.', oDedo(d), d.corda, d.casa);
  return tr('{0} vai para a corda {1}, casa {2}.', oDedo(d), d.corda, d.casa);
}
const desliza = (a: DedoNoBraco, d: DedoNoBraco) => a.corda === d.corda && !a.ate && !d.ate;

/** Na troca de um acorde para outro, os lugares em que o dedo não sai e o caminho dos outros. Nulo quando não há dedo a dizer. */
export function dedosNaTroca(de: Forma, para: Forma): { ficam: { corda: number; casa: number }[]; frase: string } | null {
  const antes = dedosDaForma(de), depois = dedosDaForma(para);
  if (!antes || !depois || !(antes.length + depois.length)) return null;
  const emOrdem = [...depois].sort((a, b) => a.dedo - b.dedo);
  const era = (d: DedoNoBraco) => antes.find((a) => a.dedo === d.dedo);
  const parado = (d: DedoNoBraco) => { const a = era(d); return !!a && a.corda === d.corda && a.casa === d.casa && a.ate === d.ate; };
  const ficam = emOrdem.filter(parado), andam = emOrdem.filter((d) => !parado(d));
  const saem = antes.filter((a) => !depois.some((d) => d.dedo === a.dedo)).sort((a, b) => a.dedo - b.dedo);
  const semLevantar = !saem.length && andam.every((d) => { const a = era(d); return !!a && desliza(a, d); });
  // O dedo que não sai da corda guia os outros: vem primeiro.
  const guias = ficam.length || semLevantar ? [] : andam.filter((d) => { const a = era(d); return !!a && desliza(a, d); });
  const nomes = ficam.map((d) => `o ${NOMES[d.dedo - 1]}`);
  const comeco = nomes.length ? `${nomes.join(', ').replace(/, ([^,]*)$/, ' e $1').replace(/^o/, 'O')} ${nomes.length > 1 ? tr('ficam parados') : tr('fica parado')}.`
    : semLevantar ? tr('Nenhum dedo precisa levantar.')
    : guias.length ? guias.map((d) => comoChega(era(d), d).replace('.', tr(', sem levantar.'))).join(' ')
    : tr('Nenhum dedo fica parado: levante todos juntos e pouse todos juntos.');
  return {
    ficam: ficam.map(({ corda, casa }) => ({ corda, casa })),
    frase: [comeco, ...andam.filter((d) => !guias.includes(d)).map((d) => comoChega(era(d), d)), ...saem.map((d) => `${oDedo(d)} sai.`)].join(' '),
  };
}

const POR_ACORDE = 1.6;
const ENTRE_CORDAS = 0.03;
const VOLUME = 0.12;

/** Os dois acordes soando, ida e volta, e qual deles soa na nota de número `vez`. */
export function trocaParaOuvir(de: Forma, para: Forma): { quadro: Quadro; qualSoa: (vez: number) => number } {
  const tocadas = [de, para, de, para].flatMap((forma, i) => forma
    .flatMap((casa, c) => (casa === null ? [] : [{ corda: forma.length - c, casa }]))
    .map((onde, c) => ({ ...onde, qual: i % 2, em: i * POR_ACORDE + c * ENTRE_CORDAS })));
  const sons = tocadas.map(({ corda, casa, em }) => ({ nota: notaDaCorda(AFINACAO_VIOLAO, corda, casa), em, dura: POR_ACORDE, volume: VOLUME }));
  return { quadro: noBraco('A troca', AFINACAO_VIOLAO, tocadas, sons), qualSoa: (vez) => tocadas[vez]!.qual };
}
