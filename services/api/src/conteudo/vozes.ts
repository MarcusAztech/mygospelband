import { FAIXA_DO_NAIPE, type AcordeEmGrau, type AcordeEmVozes, type MusicaEmGraus, type Naipe, type ParteEmVozes } from '@mgb/contratos';
import { classeDe, grausDoTom } from './graus.js';

/**
 * Abre os acordes em quatro vozes. Entre todas as aberturas que cabem nas faixas, fica o caminho em que as vozes
 * andam menos e não correm em quintas nem oitavas paralelas. Sem banco e sem sorteio: a mesma cifra dá as mesmas linhas.
 */

type Abertura = Pick<AcordeEmVozes, Naipe>;
/** Mais do que isto numa parte cansa quem está aprendendo a linha. */
const ACORDES_POR_PARTE = 8;
const NAIPES = ['soprano', 'contralto', 'tenor', 'baixo'] as const;
const PARES = NAIPES.flatMap((a, i) => NAIPES.slice(i + 1).map((b) => [a, b] as const));
const CUSTO = { semQuinta: 6, tercaDobrada: 3, paralela: 25, pulo: 4 };
const PULO = 5;

const notasNaFaixa = (naipe: Naipe, classes: number[]) => {
  const { grave, aguda } = FAIXA_DO_NAIPE[naipe];
  return Array.from({ length: aguda - grave + 1 }, (_, i) => grave + i).filter((n) => classes.includes(n % 12));
};
const meio = (naipe: Naipe) => (FAIXA_DO_NAIPE[naipe].grave + FAIXA_DO_NAIPE[naipe].aguda) / 2;

function aberturas({ acorde, notas }: AcordeEmGrau): { vozes: Abertura; custo: number }[] {
  const [fundamental, segunda, terceira] = notas.map((n) => n % 12) as [number, number, number];
  const classes = [...new Set([fundamental, segunda, terceira])];
  const invertido = /\/([A-G][#b]?)/.exec(acorde);
  const saida: { vozes: Abertura; custo: number }[] = [];
  for (const baixo of notasNaFaixa('baixo', [invertido ? classeDe(invertido[1]!) : fundamental])) {
    for (const tenor of notasNaFaixa('tenor', classes)) {
      if (tenor < baixo) continue;
      for (const contralto of notasNaFaixa('contralto', classes)) {
        if (contralto <= tenor || contralto - tenor > 12) continue;
        for (const soprano of notasNaFaixa('soprano', classes)) {
          if (soprano <= contralto || soprano - contralto > 12) continue;
          const vozes = { soprano, contralto, tenor, baixo };
          const cantadas = NAIPES.map((n) => vozes[n] % 12);
          // A fundamental e a terça dizem qual é o acorde; a quinta pode faltar.
          if (!cantadas.includes(fundamental) || !cantadas.includes(segunda)) continue;
          const custo = (cantadas.includes(terceira) ? 0 : CUSTO.semQuinta)
            + (classes.length === 3 && cantadas.filter((c) => c === segunda).length > 1 ? CUSTO.tercaDobrada : 0)
            // Perto do meio da faixa é mais fácil de cantar.
            + NAIPES.reduce((s, n) => s + Math.abs(vozes[n] - meio(n)), 0) / 8;
          saida.push({ vozes, custo });
        }
      }
    }
  }
  return saida;
}

function passagem(a: Abertura, b: Abertura): number {
  let custo = 0;
  for (const n of NAIPES) {
    const anda = Math.abs(b[n] - a[n]);
    custo += n === 'baixo' ? anda / 4 : anda + Math.max(0, anda - PULO) * CUSTO.pulo;
  }
  for (const [x, y] of PARES) {
    const depois = (b[x] - b[y]) % 12;
    if ((depois === 0 || depois === 7) && (a[x] - a[y]) % 12 === depois && (b[x] - a[x]) * (b[y] - a[y]) > 0) custo += CUSTO.paralela;
  }
  return custo;
}

function linhas(acordes: AcordeEmGrau[]): AcordeEmVozes[] {
  type Passo = { vozes: Abertura; custo: number; de: Passo | null };
  let atuais: Passo[] = [];
  acordes.forEach((acorde, i) => {
    atuais = aberturas(acorde).map(({ vozes, custo }) => {
      if (i === 0) return { vozes, custo, de: null };
      let melhor: Passo | null = null;
      let menor = Infinity;
      for (const antes of atuais) {
        const total = antes.custo + passagem(antes.vozes, vozes);
        if (total < menor) { menor = total; melhor = antes; }
      }
      return { vozes, custo: custo + menor, de: melhor };
    });
  });
  let passo: Passo | null = atuais.reduce((a, b) => (b.custo < a.custo ? b : a));
  const saida: AcordeEmVozes[] = [];
  for (let i = acordes.length - 1; passo; passo = passo.de, i--) saida.unshift({ acorde: acordes[i]!.acorde, romano: acordes[i]!.romano, ...passo.vozes });
  return saida;
}

export const emVozes = (partes: MusicaEmGraus['partes']): ParteEmVozes[] =>
  partes.map(({ parte, acordes }) => ({ parte, acordes: linhas(acordes.slice(0, ACORDES_POR_PARTE)), cortada: acordes.length > ACORDES_POR_PARTE }));

/** O primeiro caminho comum do tom, para quem ainda não tem música com cifra. */
export function caminhoComum(tom: string): Pick<MusicaEmGraus, 'tom' | 'partes'> {
  const { tom: nome, graus, caminhos } = grausDoTom(tom)!;
  const acordes = caminhos[0]!.map((n) => ({ ...graus[n - 1]!, doTom: true }));
  return { tom: nome, partes: [{ parte: null, acordes }] };
}
