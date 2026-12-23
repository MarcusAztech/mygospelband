import type { AreaDaPratica, PontosDaPratica } from '@mgb/contratos';
import { NOTA_FIRME } from '@mgb/contratos';
import { NO_INSTRUMENTO } from './mes-de-pratica';

type Ponto = PontosDaPratica['itens'][number];

export const NOME_DA_AREA: Record<AreaDaPratica, string> = { tempo: 'Tocar no tempo', notas: 'Acertar as notas', acordes: 'Acertar os acordes', canto: 'Cantar afinado' };

/** O canto já diz o instrumento. Nos outros, só vale dizer quando a pessoa estuda mais de um. */
export const ondeDoPonto = ({ instrumento, area }: Ponto, itens: Ponto[]): string | null =>
  (area !== 'canto' && new Set(itens.map((i) => i.instrumento)).size > 1 ? NO_INSTRUMENTO[instrumento] : null);

/** Em uma frase. Os itens vêm com a área mais fraca primeiro. */
export function resumoDosPontos(itens: Ponto[]): string {
  const [pior] = itens;
  if (!pior || pior.nota >= NOTA_FIRME) return 'Está tudo firme. Bom momento para uma aula nova.';
  const nome = NOME_DA_AREA[pior.area];
  const onde = ondeDoPonto(pior, itens);
  return `O que mais escapa é ${nome[0]!.toLowerCase()}${nome.slice(1)}${onde ? `, ${onde}` : ''}.`;
}

/** Menos do que isto pode ser só um dia melhor ou pior. */
const MUDANCA = 5;

export function fraseDaMudanca({ nota, antes }: Ponto): string | null {
  if (antes === null) return null;
  const mudou = nota - antes;
  return Math.abs(mudou) < MUDANCA ? 'Parecido com o mês anterior.' : `${mudou > 0 ? 'Subiu' : 'Caiu'} ${Math.abs(mudou)} pontos em um mês.`;
}
