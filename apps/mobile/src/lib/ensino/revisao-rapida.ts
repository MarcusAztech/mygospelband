import { tr } from '@/lib/idioma';
import { NOTA_PARA_CONCLUIR, type InstrumentoEnsino, type RevisaoRapida } from '@mgb/contratos';
import { INSTRUMENTOS_ENSINO } from './instrumentos';

const MINIMO = 3; // o mesmo do servidor

/** Tira as aulas cuja nota ainda espera no aparelho: para o servidor, elas continuam vencidas. */
export function semAsJaRevistas(revisao: RevisaoRapida, esperando: string[]): RevisaoRapida {
  const itens = revisao.itens.filter((i) => !esperando.includes(i.aulaId));
  if (itens.length === revisao.itens.length) return revisao;
  if (itens.length < MINIMO) return { instrumento: null, minutos: 0, itens: [] };
  return { ...revisao, itens, minutos: Math.round((revisao.minutos * itens.length) / revisao.itens.length) };
}

/** Nulo quando não há o bastante para rever. */
export function conviteDaRevisao({ itens, minutos }: Pick<RevisaoRapida, 'itens' | 'minutos'>): string | null {
  const primeira = itens[0];
  if (!primeira) return null;
  const { rotulo } = INSTRUMENTOS_ENSINO[primeira.aulaId.split('-')[0] as InstrumentoEnsino];
  return tr('{0} aulas de {1} já passaram do dia de rever. Um exercício de cada, uns {2} min.', itens.length, rotulo.toLowerCase(), minutos);
}

/** Exercício sem nota conta como zero, como na aula. */
export function resultadoDaRevisao<T>(itens: T[], notas: (number | null)[]): { frase: string; voltam: T[] } {
  const voltam = itens.filter((_, i) => (notas[i] ?? 0) < NOTA_PARA_CONCLUIR);
  const firmes = itens.length - voltam.length;
  if (!voltam.length) return { voltam, frase: tr('Todas continuam na mão. Cada uma volta daqui a alguns dias.') };
  if (!firmes) return { voltam, frase: tr('Escaparam da mão, e é para isso que serve rever. Todas voltam amanhã.') };
  return { voltam, frase: tr('{0} de {1} {2} na mão. {3} amanhã.', firmes, itens.length, firmes === 1 ? 'continua' : 'continuam', voltam.length === 1 ? tr('A outra volta') : tr('As outras voltam')) };
}
