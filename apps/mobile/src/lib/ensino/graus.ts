import { tr } from '@/lib/idioma';
import type { GrauDoTom } from '@mgb/contratos';
import type { Som } from './treino-ouvido';

/** Regras da teoria em graus no app, sem som nem tela. */

export const PAPEIS: Record<GrauDoTom['papel'], string> = { repouso: tr('Repouso'), preparacao: tr('Preparação'), tensao: tr('Tensão') };

const FRASES: Record<GrauDoTom['papel'], string> = {
  repouso: tr('repouso. Soa calmo e pode ficar no lugar da casa.'),
  preparacao: tr('preparação. Sai da casa e abre caminho para a tensão.'),
  tensao: tr('tensão. O ouvido pede para voltar à casa.'),
};

export function explicarGrau(g: GrauDoTom, tom: string): string {
  const inicio = tr('{0} é o {1} de {2}:', g.acorde, g.romano, tom);
  if (g.numero === 1) return tr('{0} a casa. A música costuma terminar aqui.', inicio);
  if (g.romano === 'v') return tr('{0} tensão. Muitas músicas trocam por {1} maior, que puxa mais para a casa.', inicio, g.acorde.replace(/m$/, ''));
  return `${inicio} ${FRASES[g.papel]}`;
}

/** Para o leitor de tela, que leria "vi" como palavra. */
export const falar = (g: GrauDoTom) =>
  `${g.numero}º grau, ${g.romano.endsWith('°') ? 'diminuto' : g.romano === g.romano.toUpperCase() ? 'maior' : 'menor'}, ${g.acorde}`;

/** Um acorde por segundo; o último soa mais. */
export const emSequencia = (acordes: { notas: number[] }[]): Som[] =>
  acordes.map(({ notas }, i) => ({ notas, em: i, dura: i === acordes.length - 1 ? 1.8 : 1 }));

/** Quando cada acorde passa a ser o da vez, em segundos a partir do som. */
export const acendem = <A extends { acorde: string; notas: number[] }>(acordes: A[]) => emSequencia(acordes).map(({ em }, i) => ({ acorde: acordes[i]!.acorde, em }));

export interface PerguntaGrau { pergunta: string; opcoes: string[]; certa: number }

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/** Seis graus sorteados: metade pergunta o acorde, metade pergunta o grau. */
export function montarPerguntas(tom: string, graus: GrauDoTom[]): PerguntaGrau[] {
  return embaralhar(graus).slice(0, 6).map((g, i) => {
    const pedeAcorde = i % 2 === 0;
    const mostrar = (x: GrauDoTom) => (pedeAcorde ? x.acorde : x.romano);
    const opcoes = embaralhar([g, ...embaralhar(graus.filter((x) => x !== g)).slice(0, 3)]);
    return {
      pergunta: pedeAcorde ? tr('Em {0}, qual acorde é o {1}?', tom, g.romano) : tr('Em {0}, que grau é {1}?', tom, g.acorde),
      opcoes: opcoes.map(mostrar), certa: opcoes.indexOf(g),
    };
  });
}
