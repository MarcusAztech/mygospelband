import { NOTA_PARA_CONCLUIR, type PraticaLivre, type TreinosRapidos } from '@mgb/contratos';

/**
 * O treino rápido que vale fazer agora. O primeiro do dia retoma o que ficou fraco: só com novidade, quem foi mal num
 * treino voltaria a ele semanas depois. Os seguintes trazem o que nunca foi feito e, sem nenhum, o mais parado.
 */
export function sugerirRapido(itens: TreinosRapidos['itens'], hoje: string): { tipo: PraticaLivre; motivo: string | null } | null {
  const meus = itens.filter((i) => i.paraMim);
  const porFazer = meus.filter((i) => i.ultima?.dia !== hoje)
    .sort((a, b) => (a.ultima?.dia ?? '').localeCompare(b.ultima?.dia ?? '') || (a.ultima?.nota ?? 0) - (b.ultima?.nota ?? 0));
  const primeiroDoDia = porFazer.length === meus.length;
  const fraco = primeiroDoDia && porFazer.find((i) => i.ultima && i.ultima.nota < NOTA_PARA_CONCLUIR);
  if (fraco) return { tipo: fraco.tipo, motivo: `Ficou abaixo de ${NOTA_PARA_CONCLUIR} da última vez. Retome antes de um novo.` };
  const [parado] = porFazer;
  return parado ? { tipo: parado.tipo, motivo: parado.ultima ? 'É o que está parado há mais tempo.' : null } : null;
}
