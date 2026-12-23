import { AFINACAO_VIOLAO, type Forma } from '../musicas/acorde';
import { noBraco, type Quadro } from './aula-no-instrumento';
import { notaDaCorda } from './avaliacao';
import { type DedoNoBraco, dedosDaForma } from './em-3d/pose';

const NOMES = ['indicador', 'médio', 'anelar', 'mindinho'];
const oDedo = (d: DedoNoBraco) => `O ${NOMES[d.dedo - 1]}`;

function comoChega(antes: DedoNoBraco | undefined, d: DedoNoBraco): string {
  if (d.ate) return `${oDedo(d)} deita na casa ${d.casa}, da corda ${d.corda} à ${d.ate}.`;
  if (!antes) return `${oDedo(d)} entra na corda ${d.corda}, casa ${d.casa}.`;
  if (desliza(antes, d)) return `${oDedo(d)} desliza na corda ${d.corda} até a casa ${d.casa}.`;
  return `${oDedo(d)} vai para a corda ${d.corda}, casa ${d.casa}.`;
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
  const comeco = nomes.length ? `${nomes.join(', ').replace(/, ([^,]*)$/, ' e $1').replace(/^o/, 'O')} ${nomes.length > 1 ? 'ficam parados' : 'fica parado'}.`
    : semLevantar ? 'Nenhum dedo precisa levantar.'
    : guias.length ? guias.map((d) => comoChega(era(d), d).replace('.', ', sem levantar.')).join(' ')
    : 'Nenhum dedo fica parado: levante todos juntos e pouse todos juntos.';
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
