import { tr } from '@/lib/idioma';
import type { AreaDaPratica, PontosDaPratica } from '@mgb/contratos';
import { NOTA_FIRME } from '@mgb/contratos';
import { NO_INSTRUMENTO } from './mes-de-pratica';

type Ponto = PontosDaPratica['itens'][number];

export const NOME_DA_AREA: Record<AreaDaPratica, string> = { tempo: tr('Tocar no tempo'), notas: tr('Acertar as notas'), acordes: tr('Acertar os acordes'), canto: tr('Cantar afinado') };

/** O canto já diz o instrumento. Nos outros, só vale dizer quando a pessoa estuda mais de um. */
export const ondeDoPonto = ({ instrumento, area }: Ponto, itens: Ponto[]): string | null =>
  (area !== 'canto' && new Set(itens.map((i) => i.instrumento)).size > 1 ? NO_INSTRUMENTO[instrumento] : null);

/** Em uma frase. Os itens vêm com a área mais fraca primeiro. */
export function resumoDosPontos(itens: Ponto[]): string {
  const [pior] = itens;
  if (!pior || pior.nota >= NOTA_FIRME) return tr('Está tudo firme. Bom momento para uma aula nova.');
  const nome = NOME_DA_AREA[pior.area];
  const onde = ondeDoPonto(pior, itens);
  return tr('O que mais escapa é {0}{1}{2}.', nome[0]!.toLowerCase(), nome.slice(1), onde ? `, ${onde}` : '');
}

/** Menos do que isto pode ser só um dia melhor ou pior. */
const MUDANCA = 5;

export function fraseDaMudanca({ nota, antes }: Ponto): string | null {
  if (antes === null) return null;
  const mudou = nota - antes;
  return Math.abs(mudou) < MUDANCA ? tr('Parecido com o mês anterior.') : tr('{0} {1} pontos em um mês.', mudou > 0 ? tr('Subiu') : tr('Caiu'), Math.abs(mudou));
}
