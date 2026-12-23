import { type AreaDaPratica, NOTA_PARA_CONCLUIR, type PontosDaPratica, type PraticaLivre, type TreinosRapidos } from '@mgb/contratos';
import { somarDias } from './dia.js';

const AREA: Record<AreaDaPratica, string> = { tempo: 'Tocar no tempo', notas: 'Acertar as notas', acordes: 'Acertar os acordes', canto: 'Cantar afinado' };

/** O mesmo treino todo dia cansa: entre uma vez e outra, o que escapa espera estes dias. */
const DESCANSO = 3;

/**
 * O treino rápido que vale fazer agora. O primeiro do dia retoma o que ficou fraco: só com novidade, quem foi mal num
 * treino voltaria a ele semanas depois. Sem nada fraco, ataca o que mais escapa nas aulas e músicas (`escapa`, a área mais fraca primeiro). Os seguintes trazem o que nunca foi feito e, sem nenhum, o mais parado.
 */
export function sugerirRapido(itens: TreinosRapidos['itens'], hoje: string, escapa: Pick<PontosDaPratica['itens'][number], 'area' | 'treino'>[] = []): { tipo: PraticaLivre; motivo: string | null } | null {
  const meus = itens.filter((i) => i.paraMim);
  const porFazer = meus.filter((i) => i.ultima?.dia !== hoje)
    .sort((a, b) => (a.ultima?.dia ?? '').localeCompare(b.ultima?.dia ?? '') || (a.ultima?.nota ?? 0) - (b.ultima?.nota ?? 0));
  const primeiroDoDia = porFazer.length === meus.length;
  const fraco = primeiroDoDia && porFazer.find((i) => i.ultima && i.ultima.nota < NOTA_PARA_CONCLUIR);
  if (fraco) return { tipo: fraco.tipo, motivo: `Ficou abaixo de ${NOTA_PARA_CONCLUIR} da última vez. Retome antes de um novo.` };
  const descansado = (tipo: PraticaLivre | null) => porFazer.some((i) => i.tipo === tipo && (i.ultima?.dia ?? '') <= somarDias(hoje, -DESCANSO));
  const alvo = primeiroDoDia ? escapa.findIndex((e) => descansado(e.treino)) : -1;
  if (alvo >= 0) {
    const { area, treino } = escapa[alvo]!;
    return { tipo: treino!, motivo: `${AREA[area]} ${alvo === 0 ? 'é o que mais escapa' : 'também escapa'} nas suas aulas e músicas.` };
  }
  const [parado] = porFazer;
  return parado ? { tipo: parado.tipo, motivo: parado.ultima ? 'É o que está parado há mais tempo.' : null } : null;
}
